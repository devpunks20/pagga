package config

import (
	"log"
	"sync"

	"github.com/ilyakaznacheev/cleanenv"
)

// Config for Pagga backend.
type Config struct {
	AppConfig struct {
		PostgresSQL struct {
			Username string `env:"POSTGRES_USER"`
			Password string `env:"POSTGRES_PASSWORD"`
			Host     string `env:"POSTGRES_HOST"`
			Port     string `env:"POSTGRES_PORT" env-default:"5432"`
			Database string `env:"POSTGRES_DB"`
		}
		Api struct {
			HttpPort    string `env:"HTTP_PORT" env-default:"8006"`
			BaseURL     string `env:"API_BASE_URL" env-default:"http://localhost:8006"`
			FrontendURL string `env:"FRONTEND_URL" env-default:"http://localhost:3000"`
		}
		JWTToken struct {
			JwtSecret          string `env:"JWT_SECRET"`
			JwtAccessTokenTTL  int32  `env:"JWT_ACCESS_TOKEN_TTL" env-default:"1440"`   // minutes
			JwtRefreshTokenTTL int32  `env:"JWT_REFRESH_TOKEN_TTL" env-default:"10080"` // minutes
		}
		SMTP struct {
			Host     string `env:"SMTP_HOST"`
			Port     string `env:"SMTP_PORT" env-default:"587"`
			Username string `env:"SMTP_USERNAME"`
			Password string `env:"SMTP_PASSWORD"`
			From     string `env:"SMTP_FROM"`
		}
		Privy struct {
			AppID         string `env:"PRIVY_APP_ID"`
			AppSecret     string `env:"PRIVY_APP_SECRET"`
			APIURL        string `env:"PRIVY_API_URL" env-default:"https://api.privy.io/v1"`
			WebhookSecret string `env:"PRIVY_WEBHOOK_SECRET"`
		}
		Claude struct {
			APIKey string `env:"CLAUDE_API_KEY"`
			Model  string `env:"CLAUDE_MODEL" env-default:"claude-sonnet-4-5-20250929"`
		}
		Grid struct {
			APIKey      string `env:"GRID_API_KEY"`
			BaseURL     string `env:"GRID_BASE_URL" env-default:"https://developer-api.squads.so"`
			Environment string `env:"GRID_ENVIRONMENT" env-default:"devnet"` // devnet or mainnet
		}
		Helius struct {
			APIKey  string `env:"HELIUS_API_KEY"`
			Network string `env:"HELIUS_NETWORK" env-default:"mainnet"` // mainnet or devnet
		}
		X402 struct {
			PlatformWallet string `env:"PAGGA_PLATFORM_WALLET"`
			Network        string `env:"PAGGA_SOLANA_NETWORK" env-default:"devnet"`
		}
		HubAgent struct {
			Enabled bool `env:"PAGGA_HUB_AGENT" env-default:"true"`
		}
		Voyage struct {
			APIKey string `env:"VOYAGE_API_KEY"`
			Model  string `env:"VOYAGE_MODEL" env-default:"voyage-3-lite"`
		}
	}
}

var (
	instance *Config
	once     sync.Once
)

// GetConfig reads configuration from environment once and returns shared instance.
func GetConfig() *Config {
	once.Do(func() {
		instance = &Config{}

		if err := cleanenv.ReadEnv(instance); err != nil {
			helpText := "Pagga backend"
			help, _ := cleanenv.GetDescription(instance, &helpText)
			log.Print(help)
			log.Fatal(err)
		}
	})

	return instance
}
