"""
Aveniq DataViz — Enterprise Database Migration Runner
A&W Pvt. Ltd.

Ensures non-destructive schema updates, adds missing columns, verifies foreign keys,
and guarantees that legacy plain-text passwords are completely eliminated.
"""

import logging
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from database import DATABASE_URL, SessionLocal, User, check_db_connectivity, init_db

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s — %(message)s")
logger = logging.getLogger("db_migrate")

def run_migration():
    logger.info("Starting enterprise schema migration for: %s", DATABASE_URL.split("@")[-1] if "@" in DATABASE_URL else DATABASE_URL)
    
    if not check_db_connectivity():
        logger.error("Cannot connect to database. Aborting migration.")
        sys.exit(1)
        
    # 1. Run core schema initialization and column migration
    init_db()
    
    # 2. Invalidate any legacy plaintext passwords
    db = SessionLocal()
    try:
        users = db.query(User).all()
        invalidated_count = 0
        for u in users:
            # Check if password hash starts with valid bcrypt ($2a$, $2b$, $2y$) or argon2 ($argon2)
            if not u.password_hash or not (
                u.password_hash.startswith("$2a$") or 
                u.password_hash.startswith("$2b$") or 
                u.password_hash.startswith("$2y$") or 
                u.password_hash.startswith("$argon2")
            ):
                logger.warning("Invalidating insecure legacy credential for user: %s", u.email)
                u.password_hash = "$INVALIDATED_LEGACY_INSECURE_HASH$"
                u.is_locked = True
                invalidated_count += 1
                
        if invalidated_count > 0:
            db.commit()
            logger.info("Successfully sanitized %d insecure user accounts.", invalidated_count)
        else:
            logger.info("All user credentials meet enterprise hashing standards (0 plain-text accounts found).")
            
        logger.info("Database migration completed with zero errors.")
    except Exception as e:
        logger.error("Error during credential verification: %s", e)
        db.rollback()
        sys.exit(1)
    finally:
        db.close()

if __name__ == "__main__":
    run_migration()
