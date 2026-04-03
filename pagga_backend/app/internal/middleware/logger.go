package middleware

import (
	"fmt"
	"time"

	"pagga_backend/app/pkg/logging"

	"github.com/gin-gonic/gin"
)

// RequestLogger logs HTTP requests with timing information
func RequestLogger(log *logging.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		path := c.Request.URL.Path
		raw := c.Request.URL.RawQuery

		// Process request
		c.Next()

		// Calculate latency
		latency := time.Since(start)

		// Get status code
		statusCode := c.Writer.Status()

		// Build query string
		if raw != "" {
			path = path + "?" + raw
		}

		// Log based on status code
		logMsg := fmt.Sprintf("%s %s | %d | %v | %s",
			c.Request.Method,
			path,
			statusCode,
			latency,
			c.ClientIP(),
		)

		switch {
		case statusCode >= 500:
			log.Errorf("❌ %s", logMsg)
		case statusCode >= 400:
			log.Warnf("⚠️  %s", logMsg)
		case statusCode >= 300:
			log.Infof("➡️  %s", logMsg)
		default:
			log.Infof("✅ %s", logMsg)
		}
	}
}

// Recovery middleware recovers from panics
func Recovery(log *logging.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		defer func() {
			if err := recover(); err != nil {
				log.Errorf("🚨 PANIC RECOVERED: %v", err)
				c.JSON(500, gin.H{
					"error": "internal_server_error",
					"message": "An unexpected error occurred",
				})
				c.Abort()
			}
		}()
		c.Next()
	}
}
