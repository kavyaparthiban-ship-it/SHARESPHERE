-- ShareSphere schema. All coordinates are supplied by users or labelled demo data.
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(40),
    role ENUM('donor', 'recipient', 'admin') NOT NULL DEFAULT 'donor',
    status ENUM('active', 'pending', 'suspended') NOT NULL DEFAULT 'active',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_users_role (role),
    INDEX idx_users_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS organizations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    organization_name VARCHAR(180) NOT NULL,
    organization_type VARCHAR(80) NOT NULL,
    registration_details TEXT,
    verification_status ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
    verification_note VARCHAR(255),
    address VARCHAR(255),
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    capacity_kg DECIMAL(10, 2) DEFAULT 100,
    needed_categories JSON,
    is_demo TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_org_verification (verification_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS donations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    donor_id INT NOT NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    category ENUM('Cooked Meals', 'Fruits', 'Vegetables', 'Bakery', 'Packaged Food', 'Dairy', 'Other') NOT NULL,
    quantity DECIMAL(10, 2) NOT NULL,
    remaining_quantity DECIMAL(10, 2) NOT NULL,
    unit ENUM('kg', 'meals', 'packets', 'boxes') NOT NULL DEFAULT 'kg',
    food_type ENUM('vegetarian', 'non-vegetarian', 'vegan') NOT NULL DEFAULT 'vegetarian',
    allergen_details VARCHAR(255),
    storage_details TEXT,
    preparation_time VARCHAR(120),
    best_before DATETIME,
    pickup_deadline DATETIME NOT NULL,
    address VARCHAR(255) NOT NULL,
    pickup_instructions TEXT,
    contact_name VARCHAR(120),
    contact_phone VARCHAR(40),
    contact_email VARCHAR(190),
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    image_path VARCHAR(500),
    status ENUM('available', 'unavailable', 'completed') NOT NULL DEFAULT 'available',
    is_demo TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_donations_status (status),
    INDEX idx_donations_category (category),
    INDEX idx_donations_deadline (pickup_deadline),
    INDEX idx_donations_created (created_at),
    INDEX idx_donations_donor (donor_id),
    CONSTRAINT chk_positive_quantity CHECK (quantity > 0),
    CONSTRAINT chk_remaining CHECK (remaining_quantity >= 0 AND remaining_quantity <= quantity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS donation_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    donation_id INT NOT NULL,
    recipient_id INT NOT NULL,
    requested_quantity DECIMAL(10, 2) NOT NULL,
    pickup_preference DATETIME NOT NULL,
    message TEXT,
    status ENUM('pending', 'accepted', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (donation_id) REFERENCES donations(id) ON DELETE CASCADE,
    FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_requests_donation (donation_id),
    INDEX idx_requests_recipient (recipient_id),
    INDEX idx_requests_status (status),
    CONSTRAINT chk_request_quantity CHECK (requested_quantity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pickups (
    id INT AUTO_INCREMENT PRIMARY KEY,
    request_id INT NOT NULL UNIQUE,
    pickup_schedule DATETIME NOT NULL,
    pickup_status ENUM('pickup_pending', 'pickup_confirmed', 'ready_for_pickup', 'collected', 'completed') NOT NULL DEFAULT 'pickup_pending',
    pickup_instructions TEXT,
    completed_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (request_id) REFERENCES donation_requests(id) ON DELETE CASCADE,
    INDEX idx_pickups_status (pickup_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    message VARCHAR(500) NOT NULL,
    type VARCHAR(60) NOT NULL,
    related_entity_id INT,
    read_status TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notifications_user (user_id, read_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS impact_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    donation_id INT NOT NULL,
    quantity_redistributed DECIMAL(10, 2) NOT NULL,
    unit ENUM('kg', 'meals', 'packets', 'boxes') NOT NULL,
    completed_at DATETIME NOT NULL,
    FOREIGN KEY (donation_id) REFERENCES donations(id) ON DELETE CASCADE,
    INDEX idx_impact_completed (completed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS password_resets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    expires_at DATETIME NOT NULL,
    used TINYINT(1) NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
