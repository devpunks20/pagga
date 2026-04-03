package main

import (
	"context"
	"net/http"
	"os"
	"strings"
	"time"

	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/controller"
	database "pagga_backend/app/internal/db"
	"pagga_backend/app/internal/middleware"
	"pagga_backend/app/internal/services"
	st "pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"golang.org/x/sync/errgroup"

	_ "pagga_backend/app/docs"
)

// @title           Pagga Backend API
// @version         1.0
// @description     Backend API for contracts and users
// @BasePath        /api/v1/

// @securityDefinitions.apikey BearerAuth
// @in header
// @name Authorization
// @description Введите токен авторизации в формате: Bearer {token}

// validateEnvironment checks that all required environment variables are set
func validateEnvironment(log *logging.Logger) {
	apiKey := os.Getenv("CLAUDE_API_KEY")

	// If API key is set, validate its format
	if apiKey != "" {
		if !strings.HasPrefix(apiKey, "sk-ant-") {
			log.Fatalf("FATAL: CLAUDE_API_KEY has invalid format (must start with 'sk-ant-')")
		}
		log.Infoln("✅ CLAUDE_API_KEY validated")
	} else {
		log.Warnln("⚠️  CLAUDE_API_KEY not set - agent features will not work")
	}
}

func main() {
	logging.Init()
	log := logging.GetLogger()
	log.Infoln("logger initialized")

	// Init config
	cfg := config.GetConfig()
	log.Infoln("config initialized")

	// Validate environment variables
	validateEnvironment(&log)

	ctx := context.Background()
	g, _ := errgroup.WithContext(ctx)

	// DB
	db, err := database.NewPostgresDB(cfg, &log)
	if err != nil {
		log.Fatalf("failed to initialize db: %v", err)
	}
	log.Infoln("database connected successfully")

	// Storage
	storage := st.NewStorage(log, cfg, db)
	log.Infoln("storage initialized")

	// Services
	servicesContainer, err := services.NewContainer(ctx, cfg, &log, storage, db)
	if err != nil {
		log.Fatalf("failed to initialize services: %v", err)
	}
	log.Infoln("services container initialized")

	// HTTP
	gin.SetMode(gin.ReleaseMode) // Production mode
	router := gin.New()

	// Apply middleware in order
	router.Use(middleware.Recovery(&log))      // Panic recovery
	router.Use(middleware.RequestLogger(&log)) // Request logging
	router.Use(middleware.SecurityHeaders())   // Security headers
	router.Use(middleware.BodySizeLimit(1 << 20)) // 1MB request body limit

	// Rate limiting: 600 requests per minute per IP
	// (higher limit to accommodate dashboard burst loads + polling in dev)
	rateLimiter := middleware.NewRateLimiter(600, time.Minute)
	router.Use(rateLimiter.RateLimit())

	// CORS middleware - locked down to production domains + localhost
	router.Use(cors.New(cors.Config{
		AllowOrigins: []string{
			"https://stage.pagga.io",
			"https://pagga.io",
			"http://localhost:3000",
			"http://localhost:3001",
			"http://localhost:3002",
			"http://localhost:3003",
			"https://pagga.stage.rpine.xyz",
		},
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization", "X-Payment"},
		ExposeHeaders:    []string{"Content-Length", "Content-Type", "Cache-Control"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	httpController := controller.NewController(*cfg, &log, storage, servicesContainer, db)
	handlers := httpController.InitRoutes(router)

	g.Go(func() error {
		log.Infof("starting HTTP server on port %s", cfg.AppConfig.Api.HttpPort)
		return http.ListenAndServe(":"+cfg.AppConfig.Api.HttpPort, handlers)
	})

	if err := g.Wait(); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
