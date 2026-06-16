package config

import (
	"fmt"
	"os"
	"time"
)

// Config holds runtime configuration loaded from environment variables.
type Config struct {
	Port            string
	DatabaseURL     string
	JWTSecret       string
	AccessTokenTTL  time.Duration
	RefreshTokenTTL time.Duration

	AdminEmail    string
	AdminPassword string
	AdminName     string

	CORSOrigins string

	// OAuth2 (reserved — leave room for future providers)
	OAuthGoogleClientID     string
	OAuthGoogleClientSecret string
	OAuthRedirectBaseURL    string
}

func getenv(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

// Load reads configuration from the environment, applying sensible defaults.
func Load() *Config {
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		dbURL = fmt.Sprintf(
			"host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=UTC",
			getenv("DB_HOST", "db"),
			getenv("DB_USER", "trainer"),
			getenv("DB_PASSWORD", "trainer"),
			getenv("DB_NAME", "trainer"),
			getenv("DB_PORT", "5432"),
			getenv("DB_SSLMODE", "disable"),
		)
	}

	return &Config{
		Port:            getenv("PORT", "8080"),
		DatabaseURL:     dbURL,
		JWTSecret:       getenv("JWT_SECRET", "change-me-in-production-please"),
		AccessTokenTTL:  15 * time.Minute,
		RefreshTokenTTL: 30 * 24 * time.Hour,

		AdminEmail:    getenv("ADMIN_EMAIL", "admin@trainer.local"),
		AdminPassword: getenv("ADMIN_PASSWORD", "admin12345"),
		AdminName:     getenv("ADMIN_NAME", "Admin"),

		CORSOrigins: getenv("CORS_ORIGINS", "*"),

		OAuthGoogleClientID:     os.Getenv("OAUTH_GOOGLE_CLIENT_ID"),
		OAuthGoogleClientSecret: os.Getenv("OAUTH_GOOGLE_CLIENT_SECRET"),
		OAuthRedirectBaseURL:    getenv("OAUTH_REDIRECT_BASE_URL", "http://localhost:8080"),
	}
}
