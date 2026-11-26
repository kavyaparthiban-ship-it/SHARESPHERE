from __future__ import annotations

import json
import sys
from datetime import datetime, timedelta
from pathlib import Path

import mysql.connector

from SHARESPHERE.backend.config import ROOT, Config
from SHARESPHERE.backend.services.auth import hash_password

DEMO_PASSWORD = "Demo123!"
ADMIN_PASSWORD = "Admin123!"


def main() -> None:
    root = mysql.connector.connect(
        host=Config.DB_HOST,
        port=Config.DB_PORT,
        user=Config.MYSQL_ROOT_USER,
        password=Config.MYSQL_ROOT_PASSWORD,
        autocommit=True,
    )
    cur = root.cursor()
    cur.execute(f"CREATE DATABASE IF NOT EXISTS `{Config.DB_NAME}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
    cur.execute(
        f"CREATE USER IF NOT EXISTS '{Config.DB_USER}'@'%' IDENTIFIED BY '{Config.DB_PASSWORD}'"
    )
    cur.execute(
        f"GRANT ALL PRIVILEGES ON `{Config.DB_NAME}`.* TO '{Config.DB_USER}'@'%'"
    )
    cur.execute("FLUSH PRIVILEGES")
    cur.close()
    root.close()

    conn = mysql.connector.connect(
        host=Config.DB_HOST,
        port=Config.DB_PORT,
        database=Config.DB_NAME,
        user=Config.DB_USER,
        password=Config.DB_PASSWORD,
        autocommit=True,
    )
    cur = conn.cursor()
    schema = (ROOT / "backend" / "schema.sql").read_text(encoding="utf-8")
    for statement in [s.strip() for s in schema.split(";") if s.strip()]:
        cur.execute(statement)
    for column in ("contact_name", "contact_phone", "contact_email"):
        cur.execute(
            "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = %s "
            "AND table_name = 'donations' AND column_name = %s",
            (Config.DB_NAME, column),
        )
        if cur.fetchone()[0] == 0:
            cur.execute(f"ALTER TABLE donations ADD COLUMN {column} VARCHAR(190) NULL")

    cur.execute("SELECT COUNT(*) FROM users WHERE email = 'admin@sharesphere.test'")
    if cur.fetchone()[0] == 0:
        seed(conn)
        print("Demo data created.")
    else:
        print("Database already seeded; skipping demo data.")
    cur.close()
    conn.close()
    print(f"Ready: {Config.DB_NAME} on {Config.DB_HOST}:{Config.DB_PORT}")


def add_user(conn, name, email, password, role, phone, org, org_type, address, lat, lon, verification, categories=None, capacity=150):
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO users (full_name, email, password_hash, phone, role, status) VALUES (%s,%s,%s,%s,%s,'active')",
        (name, email, hash_password(password), phone, role),
    )
    user_id = cur.lastrowid
    cur.execute(
        "INSERT INTO organizations (user_id, organization_name, organization_type, registration_details, "
        "verification_status, address, latitude, longitude, capacity_kg, needed_categories, is_demo) "
        "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,1)",
        (
            user_id, org, org_type, "Demo registration record for local development.",
            verification, address, lat, lon, capacity, json.dumps(categories or []),
        ),
    )
    cur.close()
    return user_id


def seed(conn):
    admin = add_user(
        conn, "ShareSphere Admin", "admin@sharesphere.test", ADMIN_PASSWORD, "admin",
        "+1 503 555 0100", "ShareSphere Operations", "Platform", "Portland, OR",
        45.5152, -122.6784, "verified",
    )
    donors = [
        add_user(conn, "Maya Chen", "donor@sharesphere.test", DEMO_PASSWORD, "donor", "+1 503 555 0111",
                 "Green Table Kitchen", "Restaurant", "812 SE division St, Portland, OR",
                 45.5014, -122.6487, "verified"),
        add_user(conn, "Samuel Rivera", "baker@sharesphere.test", DEMO_PASSWORD, "donor", "+1 503 555 0122",
                 "Baker's Crumb", "Bakery", "221 NE Alberta St, Portland, OR",
                 45.5576, -122.6463, "verified"),
        add_user(conn, "Priya Patel", "market@sharesphere.test", DEMO_PASSWORD, "donor", "+1 503 555 0133",
                 "Riverside Market", "Grocery store", "1400 NW 23rd Ave, Portland, OR",
                 45.5371, -122.7002, "verified"),
    ]
    recipients = [
        add_user(conn, "Aisha Moore", "recipient@sharesphere.test", DEMO_PASSWORD, "recipient", "+1 503 555 0144",
                 "Hope Community Kitchen", "Community kitchen", "530 SE Belmont St, Portland, OR",
                 45.5121, -122.6512, "verified", ["Cooked Meals", "Vegetables", "Bakery"], 320),
        add_user(conn, "Daniel Okafor", "shelter@sharesphere.test", DEMO_PASSWORD, "recipient", "+1 503 555 0155",
                 "Shelter Together", "Shelter", "1020 SW Alder St, Portland, OR",
                 45.5191, -122.6812, "verified", ["Packaged Food", "Dairy", "Fruits"], 200),
        add_user(conn, "Lucia Gomez", "pending@sharesphere.test", DEMO_PASSWORD, "recipient", "+1 503 555 0166",
                 "New Roots Outreach", "NGO", "4300 SE Holgate Blvd, Portland, OR",
                 45.4957, -122.6221, "pending", ["Cooked Meals", "Other"], 120),
    ]

    now = datetime.now()
    listings = [
        ("Fresh vegetable surplus from market prep", "Vegetables", 24, "kg", "vegetarian",
         "Carrots, bell peppers and leafy greens packed in sealed produce crates.", "Refrigerated at 4°C. Keep sealed until collection.", 12, "1420 NW 23rd Ave, Portland, OR", 45.5374, -122.7008, "/images/vegetables.jpg", 2),
        ("Artisan bread and pastry end-of-day batch", "Bakery", 18, "boxes", "vegetarian",
         "Unsold sourdough loaves, bagels and pastries from today's bake.", "Cool, dry storage. Best consumed within 24 hours.", 8, "221 NE Alberta St, Portland, OR", 45.5576, -122.6463, "/images/bakery.jpg", 1),
        ("Community lunch: vegetable curry and rice", "Cooked Meals", 35, "meals", "vegan",
         "Freshly cooked vegan curry with rice, portioned in compostable containers.", "Hot-held at 63°C until pickup. Contains coconut.", 6, "812 SE Division St, Portland, OR", 45.5014, -122.6487, "/images/meals.jpg", 1),
        ("Seasonal orchard fruit boxes", "Fruits", 15, "boxes", "vegan",
         "Apples, pears and citrus from a local orchard delivery that arrived in excess.", "Store in a cool, dry place. No refrigeration required.", 72, "1400 NW 23rd Ave, Portland, OR", 45.5371, -122.7002, "/images/fruits.jpg", 3),
        ("Dairy surplus: milk and yoghurt", "Dairy", 20, "kg", "vegetarian",
         "Sealed milk cartons and plain yoghurt tubs with intact best-before dates.", "Refrigerated at 3°C. Contains milk.", 20, "1400 NW 23rd Ave, Portland, OR", 45.5371, -122.7002, "/images/dairy.jpg", 2),
        ("Packaged pantry staples", "Packaged Food", 42, "packets", "vegetarian",
         "Unopened rice, oats, lentils and tinned tomatoes from a cancelled event order.", "Ambient storage in a clean, dry room.", 96, "530 SE Belmont St, Portland, OR", 45.5121, -122.6512, "/images/groceries.jpg", 4),
        ("Sandwich platters from office catering", "Cooked Meals", 28, "packets", "non-vegetarian",
         "Assorted turkey and roast vegetable sandwiches, individually wrapped.", "Refrigerated at 4°C. Contains wheat, egg and dairy.", 10, "812 SE Division St, Portland, OR", 45.5014, -122.6487, "/images/meals.jpg", 1),
        ("Near-date bakery donation", "Bakery", 12, "boxes", "vegetarian",
         "Mixed breads suitable for immediate distribution.", "Baked this morning; best before tomorrow.", 14, "221 NE Alberta St, Portland, OR", 45.5576, -122.6463, "/images/bakery.jpg", 1),
        ("Salad greens and herbs", "Vegetables", 9, "kg", "vegan",
         "Baby spinach, kale and bunches of basil from a restaurant garden.", "Washed and refrigerated at 4°C.", 18, "812 SE Division St, Portland, OR", 45.5014, -122.6487, "/images/vegetables.jpg", 1),
        ("Mixed grocery rescue boxes", "Other", 16, "boxes", "vegetarian",
         "Assorted unopened pantry goods and fresh produce from a store reset.", "Sorted and boxed. Check labels for allergens.", 48, "1400 NW 23rd Ave, Portland, OR", 45.5371, -122.7002, "/images/groceries.jpg", 3),
    ]
    cur = conn.cursor()
    for title, category, qty, unit, food_type, description, storage, hours, address, lat, lon, image, deadline_days in listings:
        cur.execute(
            "INSERT INTO donations (donor_id, title, description, category, quantity, remaining_quantity, unit, "
            "food_type, allergen_details, storage_details, preparation_time, best_before, pickup_deadline, "
            "address, pickup_instructions, latitude, longitude, image_path, status, is_demo) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'available',1)",
            (
                donors[2] if category in ("Vegetables", "Fruits", "Dairy", "Other") else donors[1] if category == "Bakery" else donors[0],
                title, description, category, qty, qty, unit, food_type,
                "See description" if "Contains" not in storage else storage.split("Contains ")[1],
                storage, "Packed and ready for collection", now + timedelta(hours=deadline_days + 24),
                now + timedelta(hours=deadline_days), address, "Ring the side entrance and ask for the donation handover.",
                lat, lon, image,
            ),
        )

    completed = [
        ("Hot meal distribution surplus", "Cooked Meals", 40, "meals", donors[0], recipients[0], "/images/community.jpg", 45.5050, -122.6490),
        ("Fresh produce rescue bundle", "Vegetables", 30, "kg", donors[2], recipients[1], "/images/vegetables.jpg", 45.5360, -122.7010),
        ("Bakery donation for shelter residents", "Bakery", 22, "boxes", donors[1], recipients[0], "/images/bakery.jpg", 45.5580, -122.6470),
    ]
    for title, category, qty, unit, donor, recipient, image, lat, lon in completed:
        cur.execute(
            "INSERT INTO donations (donor_id, title, description, category, quantity, remaining_quantity, unit, "
            "food_type, allergen_details, storage_details, preparation_time, best_before, pickup_deadline, "
            "address, pickup_instructions, latitude, longitude, image_path, status, is_demo) "
            "VALUES (%s,%s,%s,%s,%s,0,%s,'vegetarian','See description','Stored safely until collection',"
            "'Packed',%s,%s,'Portland, OR','Demonstration completed pickup',%s,%s,%s,'completed',1)",
            (donor, title, "Demo record of a completed redistribution.", category, qty, unit,
             (now - timedelta(days=3)).strftime("%Y-%m-%d %H:%M:%S"),
             (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S"), lat, lon, image),
        )
        donation_id = cur.lastrowid
        cur.execute(
            "INSERT INTO donation_requests (donation_id, recipient_id, requested_quantity, pickup_preference, message, status) "
            "VALUES (%s,%s,%s,%s,'Demo completed request.','accepted')",
            (donation_id, recipient, qty, (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S")),
        )
        request_id = cur.lastrowid
        cur.execute(
            "INSERT INTO pickups (request_id, pickup_schedule, pickup_status, pickup_instructions, completed_at) "
            "VALUES (%s,%s,'completed','Demo pickup instructions.',%s)",
            (request_id, (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S"),
             (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S")),
        )
        cur.execute(
            "INSERT INTO impact_records (donation_id, quantity_redistributed, unit, completed_at) VALUES (%s,%s,%s,%s)",
            (donation_id, qty, unit, (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S")),
        )

    cur.execute(
        "INSERT INTO donation_requests (donation_id, recipient_id, requested_quantity, pickup_preference, message) "
        "VALUES (1,%s,6,%s,'Our kitchen can collect this afternoon.')",
        (recipients[0], (now + timedelta(hours=10)).strftime("%Y-%m-%d %H:%M:%S")),
    )
    cur.execute(
        "INSERT INTO donation_requests (donation_id, recipient_id, requested_quantity, pickup_preference, message) "
        "VALUES (2,%s,4,%s,'We can use these for our evening meal programme.')",
        (recipients[1], (now + timedelta(hours=16)).strftime("%Y-%m-%d %H:%M:%S")),
    )
    cur.execute(
        "INSERT INTO notifications (user_id, message, type, related_entity_id) VALUES "
        "(%s,'New request for Fresh vegetable surplus from market prep.','new_request',1),"
        "(%s,'New request for Artisan bread and pastry end-of-day batch.','new_request',2),"
        "(%s,'Your organization verification has been approved.','verification',NULL)",
        (donors[2], donors[1], recipients[0]),
    )
    conn.commit()
    cur.close()
    print("Demo accounts:")
    print(f"  admin@sharesphere.test / {ADMIN_PASSWORD}")
    print(f"  donor@sharesphere.test / {DEMO_PASSWORD}")
    print(f"  recipient@sharesphere.test / {DEMO_PASSWORD}")


if __name__ == "__main__":
    try:
        main()
    except mysql.connector.Error as exc:
        print(f"Database setup failed: {exc}", file=sys.stderr)
        raise
