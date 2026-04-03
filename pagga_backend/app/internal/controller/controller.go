package controller

import (
	"pagga_backend/app/internal/config"
	"pagga_backend/app/internal/services"
	"pagga_backend/app/internal/storage"
	"pagga_backend/app/pkg/logging"

	"gorm.io/gorm"
)

// ErrorResponse is used for Swagger error response documentation.
type ErrorResponse struct {
	Error string `json:"error" example:"error message"`
}

// Controller is a root HTTP controller wiring all sub-controllers and dependencies.
type Controller struct {
	cfg      *config.Config
	log      *logging.Logger
	storage  *storage.Storage
	services *services.Container
	db       *gorm.DB
}

// NewController constructs root controller.
func NewController(
	cfg config.Config,
	log *logging.Logger,
	st *storage.Storage,
	services *services.Container,
	db *gorm.DB,
) *Controller {
	return &Controller{
		cfg:      &cfg,
		log:      log,
		storage:  st,
		services: services,
		db:       db,
	}
}
