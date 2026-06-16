package main

import (
	"log"

	"trainer/internal/auth"
	"trainer/internal/config"
	"trainer/internal/database"
	"trainer/internal/gamification"
	"trainer/internal/handlers"
	"trainer/internal/seed"
)

func main() {
	cfg := config.Load()

	db, err := database.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("database connection failed: %v", err)
	}

	authSvc := auth.New(cfg)

	engine, err := gamification.New()
	if err != nil {
		log.Fatalf("gamification config failed: %v", err)
	}

	if err := seed.Run(db, authSvc, cfg); err != nil {
		log.Fatalf("seed failed: %v", err)
	}

	srv := handlers.NewServer(db, authSvc, engine, cfg)
	r := srv.Router()

	log.Printf("backend listening on :%s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
