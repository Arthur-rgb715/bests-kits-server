# Best Kits API

Best Kits API is a RESTful API developed with Node.js and MySQL to manage users, clothing items, categories, and outfits.

## About

This API aims to help users answer the question: "What clothes should I wear for a certain occasion?"

Through it, users can register and manage their clothes, organize them by categories, and create personalized outfits by combining different clothing items.

The API provides operations for user registration and profile management, clothing management, category browsing, and outfit creation and management.

## Technologies Used

- **Node.js:** Backend development using the native HTTP module.
- **MySQL:** Relational database management system.
- **mysql2:** MySQL database connection and query execution.
- **bcrypt:** Password hashing and verification.
- **Busboy:** Parsing multipart/form-data requests and handling image uploads.
- **dotenv:** Loading environment variables from the `.env` file.

## Project Structure

```text
best-kits-api/
├── docs/
│   ├── collection/
│   │   └── best-kits-api.json
│   └── diagrams/
│       ├── der.png
│       └── mer.png
├── src/
│   ├── database/
│   │   ├── db.js
│   │   ├── schema.sql
│   │   └── seed.sql
│   ├── middlewares/
│   │   └── authentication.js
│   ├── routes/
│   │   ├── categoryRoutes.js
│   │   ├── clothesRoutes.js
│   │   ├── looksRoutes.js
│   │   ├── routes.js
│   │   └── userRoutes.js
│   └── utils/
│       ├── readJSON.js
│       ├── readMultipart.js
│       └── response.js
├── uploads/
│   └── clothes/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
└── server.js
```

## Database Tables

The database contains five tables:

| Table | Description |
|---|---|
| `users` | Stores user information and account credentials. |
| `categories` | Stores the clothing categories available in the application. |
| `clothes` | Stores clothing items registered by users. |
| `looks` | Stores outfits created by users. |
| `look_clothes` | Establishes the relationship between looks and clothing items. |

### Database Diagrams

The database structure is represented by the following diagrams:

**MER (Entity-Relationship Model)**

![MER](docs/diagrams/MER.png)

**DER (Entity-Relationship Diagram)**

![DER](docs/diagrams/der.png)

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/best-kits-api.git

cd best-kits-api
```

### 2. Open the project (optional)

```bash
code .
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file in the project root directory, using `.env.example` as a reference.

Configure your database credentials:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=best_kits
PORT=3000
```

Replace the example values with your own MySQL credentials.

### 5. Set up the database

Use MySQL to execute the SQL files in the following order:

1. Execute `src/database/schema.sql` to create the database and tables.
2. Execute `src/database/seed.sql` to insert the initial clothing categories.

### 6. Start the server

```bash
npm run dev
```

The API will be available at:

```text
http://localhost:3000
```

## Routes

The API provides the following endpoints:

### Users

| Method | Endpoint | Description | Authentication |
|:---:|---|---|:---:|
| POST | `/api/users` | Register a new user. | No |
| POST | `/api/login` | Authenticate a user. | No |
| POST | `/api/logout` | Log out the current user. | No |
| GET | `/api/profile` | Retrieve the authenticated user's profile. | Yes |
| PUT | `/api/profile` | Update the authenticated user's profile. | Yes |

### Clothes

| Method | Endpoint | Description | Authentication |
|:---:|---|---|:---:|
| GET | `/api/clothes` | Retrieve all clothing items belonging to the authenticated user. | Yes |
| POST | `/api/clothes` | Register a new clothing item, including an optional image. | Yes |
| GET | `/api/clothes/:id` | Retrieve a specific clothing item by ID. | Yes |
| PUT | `/api/clothes/:id` | Update a clothing item and its information. | Yes |
| DELETE | `/api/clothes/:id` | Delete a clothing item. | Yes |
| PATCH | `/api/clothes/:id/favorite` | Update the favorite status of a clothing item. | Yes |

### Categories

| Method | Endpoint | Description | Authentication |
|:---:|---|---|:---:|
| GET | `/api/categories` | Retrieve all available categories. | No |
| GET | `/api/categories/:id` | Retrieve a specific category by ID. | No |
| GET | `/api/categories/my` | Retrieve category information related to the authenticated user. | Yes |
| GET | `/api/categories/count` | Retrieve clothing counts grouped by category for the authenticated user. | Yes |
| GET | `/api/categories/:id/clothes` | Retrieve the authenticated user's clothing items from a specific category. | Yes |

### Looks

| Method | Endpoint | Description | Authentication |
|:---:|---|---|:---:|
| GET | `/api/looks` | Retrieve all looks belonging to the authenticated user. | Yes |
| POST | `/api/looks` | Create a new look. | Yes |
| GET | `/api/looks/:id` | Retrieve a specific look by ID. | Yes |
| PUT | `/api/looks/:id` | Update a look's information. | Yes |
| DELETE | `/api/looks/:id` | Delete a look by ID. | Yes |
| GET | `/api/looks/:id/clothes` | Retrieve all clothing items associated with a specific look. | Yes |
| POST | `/api/looks/:id/clothes` | Add a clothing item to a specific look. | Yes |
| DELETE | `/api/looks/:id/clothes/:clothesId` | Remove a clothing item from a specific look. | Yes |

### Route Notes

- **Yes:** An authenticated session is required.
- **No:** Authentication is not required.
- The `:id` parameter represents the ID of a specific resource.
- The `:clothesId` parameter represents the ID of a clothing item.
- Clothing creation and update endpoints use `multipart/form-data` to support image uploads.
- Other endpoints that receive structured data use JSON request bodies.

## HTTP Status Codes

The API uses the following HTTP status codes:

| Status Code | Name | Description |
|:---:|---|---|
| 200 | OK | Request completed successfully. |
| 201 | Created | Resource successfully created. |
| 400 | Bad Request | Invalid request data or JSON format. |
| 401 | Unauthorized | Authentication is required or credentials are invalid. |
| 404 | Not Found | Requested resource or route was not found. |
| 409 | Conflict | A record already exists or conflicts with existing data. |
| 413 | Payload Too Large | Request body or uploaded image exceeds the allowed size. |
| 500 | Internal Server Error | An unexpected server error occurred. |

## API Testing

The API was tested using Thunder Client.

The exported collection is available at:

```text
docs/collection/best-kits-api.json
```

Import this file into Thunder Client to access the API requests and test the endpoints.

## Author

Developed by Arthur Ribeiro Amorim.

## IA Declaration
```
The use of AI was intended to understand how to use fetch() and JSON response  
AI Used -> Chat GTP
```
