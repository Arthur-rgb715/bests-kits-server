CREATE DATABASE best_kits;
USE best_kits;

CREATE TABLE users (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    profile_photo VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categories (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    icon VARCHAR(50) NULL
);

CREATE TABLE clothes (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    size VARCHAR(10) NULL,
    brand VARCHAR(50) NULL,
    description TEXT NULL,
    image VARCHAR(255) NULL,
    is_favorite BOOLEAN DEFAULT FALSE,
    times_worn INT DEFAULT 0,

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    FOREIGN KEY (category_id)
        REFERENCES categories(id)
);

CREATE TABLE looks (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

CREATE TABLE look_clothes (
    look_id INT NOT NULL,
    clothes_id INT NOT NULL,

    PRIMARY KEY (look_id, clothes_id),

    FOREIGN KEY (look_id)
        REFERENCES looks(id)
        ON DELETE CASCADE,

    FOREIGN KEY (clothes_id)
        REFERENCES clothes(id)
        ON DELETE CASCADE
);


