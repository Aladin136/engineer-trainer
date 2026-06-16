package database

import (
	"log"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"trainer/internal/models"
)

// Connect opens the Postgres connection with a retry loop (db may start slower
// than the backend in docker-compose) and runs auto-migration.
func Connect(dsn string) (*gorm.DB, error) {
	var db *gorm.DB
	var err error

	for i := 0; i < 30; i++ {
		db, err = gorm.Open(postgres.Open(dsn), &gorm.Config{
			Logger: logger.Default.LogMode(logger.Warn),
		})
		if err == nil {
			sqlDB, e := db.DB()
			if e == nil {
				if pingErr := sqlDB.Ping(); pingErr == nil {
					break
				}
			}
		}
		log.Printf("waiting for database (attempt %d/30): %v", i+1, err)
		time.Sleep(2 * time.Second)
	}
	if err != nil {
		return nil, err
	}

	if err := db.AutoMigrate(
		&models.User{},
		&models.Direction{},
		&models.Question{},
		&models.Attempt{},
		&models.UserQuestion{},
		&models.UserAchievement{},
	); err != nil {
		return nil, err
	}

	return db, nil
}
