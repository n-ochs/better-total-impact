# Requirements Document

## Introduction

This feature adds a local-only React frontend (Vite + TypeScript + shadcn-ui) to the existing Total Impact Guns scraper project. The frontend replaces the CLI workflow with a browser-based UI for triggering scrapes, browsing results, and searching/filtering products. Data storage migrates from flat JSON files to SQLite via `bun:sqlite`. A local Bun-based API server bridges the React frontend and the scraper/database layer. Unit tests use the Bun test runner.

## Glossary

- **Frontend**: The React single-page application built with Vite, TypeScript, and shadcn-ui that runs in the user's browser
- **API_Server**: A local Bun HTTP server that exposes REST endpoints for the Frontend to trigger scrapes, query products, and check scrape status
- **Scraper_Module**: The refactored scraper logic (extracted from the current CLI `scrape.ts`) that can be invoked programmatically by the API_Server
- **Database**: A local SQLite database accessed via `bun:sqlite` that stores scraped product data with timestamps
- **Product**: A scraped item with fields: name, url, imageUrl, price, rrpPrice, brand, productId
- **Category**: One of three scrape targets: firearms, accessories, or ammo
- **Scrape_Session**: A single invocation of the Scraper_Module for a given Category, tracked with a timestamp in the Database
- **Max_Page_Limit**: A user-configurable upper bound on the number of pages the Scraper_Module fetches during a Scrape_Session
- **Full_Text_Search**: A search that matches a query string against Product name, brand, and price fields simultaneously
- **Filter**: A constraint applied to narrow Product results by specific fields (brand, price range)

## Requirements

### Requirement 1: SQLite Data Storage

**User Story:** As a user, I want scraped products stored in a SQLite database with timestamps, so that I can query historical data and avoid fragile JSON file storage.

#### Acceptance Criteria

1. THE Database SHALL store each Product with all existing schema fields (name, url, imageUrl, price, rrpPrice, brand, productId) plus a Category field and a scraped_at timestamp
2. WHEN the Scraper_Module completes a Scrape_Session, THE Database SHALL persist all scraped Products with the current timestamp as scraped_at
3. WHEN the Frontend loads, THE API_Server SHALL return Products from the most recent Scrape_Session for each Category stored in the Database
4. IF the Database contains no data for a requested Category, THEN THE API_Server SHALL return an empty result set with no error

### Requirement 2: Scraper Module Refactor

**User Story:** As a developer, I want the scraper logic extracted into an importable module, so that the API_Server can invoke it programmatically without CLI prompts.

#### Acceptance Criteria

1. THE Scraper_Module SHALL export a function that accepts a Category and a Max_Page_Limit parameter and returns scraped Products
2. THE Scraper_Module SHALL maintain a 1-second delay between page fetches
3. WHEN a page returns HTTP 404 or contains zero products, THE Scraper_Module SHALL stop fetching and return all Products collected so far
4. IF a page returns a non-200/non-404 HTTP status, THEN THE Scraper_Module SHALL stop fetching and return all Products collected so far
5. THE Scraper_Module SHALL report progress (current product count) via a callback so the API_Server can relay it to the Frontend

### Requirement 3: API Server

**User Story:** As a developer, I want a local Bun HTTP server that bridges the Frontend and the Scraper_Module/Database, so that the React app can trigger scrapes and query data over HTTP.

#### Acceptance Criteria

1. THE API_Server SHALL expose an endpoint to trigger a Scrape_Session for a given Category with an optional Max_Page_Limit parameter
2. THE API_Server SHALL expose an endpoint to return the latest Products for a given Category with support for pagination, Full_Text_Search, and Filters
3. THE API_Server SHALL expose an endpoint to return the current scrape progress (product count fetched so far) while a Scrape_Session is active
4. WHILE a Scrape_Session is active, THE API_Server SHALL reject new scrape requests for the same Category with an appropriate status code
5. THE API_Server SHALL expose an endpoint to return the list of available brands for a given Category (for filter dropdowns)
6. THE API_Server SHALL serve responses with appropriate CORS headers to allow requests from the Vite dev server

### Requirement 4: Category Selection

**User Story:** As a user, I want to select a product category (firearms, accessories, or ammo) in the UI, so that I can browse and search products within that category.

#### Acceptance Criteria

1. THE Frontend SHALL display three Category options: firearms, accessories, and ammo
2. WHEN the user selects a Category, THE Frontend SHALL request and display the latest Products for that Category from the API_Server
3. THE Frontend SHALL visually indicate which Category is currently selected

### Requirement 5: Product Display and Pagination

**User Story:** As a user, I want to browse scraped products in a paginated list, so that I can navigate large result sets without performance issues.

#### Acceptance Criteria

1. THE Frontend SHALL display Products in a list or grid showing at minimum: name, brand, price, rrpPrice, and product image
2. WHEN the user clicks a Product, THE Frontend SHALL open the Product url on totalimpactguns.com in a new browser tab
3. THE Frontend SHALL paginate Product results with navigation controls (previous, next, page numbers)
4. THE Frontend SHALL perform pagination against data returned by the API_Server (server-side pagination)

### Requirement 6: Search and Filtering

**User Story:** As a user, I want full-text search and specific filters, so that I can quickly find products matching my criteria.

#### Acceptance Criteria

1. THE Frontend SHALL provide a text input for Full_Text_Search that matches against Product name, brand, and price fields
2. THE Frontend SHALL provide a brand Filter as a dropdown populated with available brands for the selected Category
3. THE Frontend SHALL provide a price range Filter with minimum and maximum price inputs
4. WHEN the user applies a search query or Filter, THE Frontend SHALL reset pagination to page 1 and display matching results
5. WHEN the user clears all search and Filter inputs, THE Frontend SHALL display the full unfiltered Product list for the selected Category
6. THE API_Server SHALL support combining Full_Text_Search with Filters in a single query (AND logic)

### Requirement 7: Scrape Trigger and Refetch

**User Story:** As a user, I want to trigger a new scrape from the UI with a configurable page limit, so that I can refresh product data without using the CLI.

#### Acceptance Criteria

1. THE Frontend SHALL display a "Refetch" button for the currently selected Category
2. THE Frontend SHALL display a Max_Page_Limit input that allows the user to set the upper page bound before triggering a scrape
3. WHEN the user clicks "Refetch", THE Frontend SHALL send a scrape request to the API_Server with the selected Category and Max_Page_Limit
4. WHILE a Scrape_Session is active, THE Frontend SHALL disable the search input, Filters, pagination controls, and the Refetch button
5. WHILE a Scrape_Session is active, THE Frontend SHALL display an indeterminate spinner with a "Fetched X products so far..." counter that updates periodically
6. WHEN a Scrape_Session completes, THE Frontend SHALL re-enable all controls and display the newly scraped Products

### Requirement 8: Initial Data Load

**User Story:** As a user, I want the app to show the latest scraped data when I open it, so that I can immediately browse products without triggering a new scrape.

#### Acceptance Criteria

1. WHEN the Frontend loads, THE Frontend SHALL request the latest Products for the default Category from the API_Server
2. IF the API_Server returns an empty result set for the default Category, THEN THE Frontend SHALL display a message indicating no data is available and suggest using the Refetch button
3. THE Frontend SHALL display the scraped_at timestamp of the currently displayed data so the user knows how fresh the results are

### Requirement 9: UI Framework and Styling

**User Story:** As a developer, I want the frontend built with Vite, React, TypeScript, and shadcn-ui with Tailwind CSS, so that the UI is modern, consistent, and maintainable.

#### Acceptance Criteria

1. THE Frontend SHALL be built using Vite as the build tool with React and TypeScript
2. THE Frontend SHALL use shadcn-ui components with Tailwind CSS for styling
3. THE Frontend SHALL use Bun as the package manager for all dependency management

### Requirement 10: Unit Testing

**User Story:** As a developer, I want unit tests with coverage reports, so that I can verify correctness and prevent regressions.

#### Acceptance Criteria

1. THE test suite SHALL use the Bun test runner (`bun test`)
2. THE test suite SHALL include a coverage report configuration
3. THE test suite SHALL include tests for the Scraper_Module parsing logic (parseProducts function)
4. THE test suite SHALL include tests for the API_Server endpoint response shapes and status codes
5. THE test suite SHALL include tests for Database query logic (search, filtering, pagination)
6. THE test suite SHALL NOT use the fast-check library

### Requirement 11: Documentation Updates

**User Story:** As a developer, I want the README.md and agents.md updated to reflect the new frontend architecture, so that project documentation stays accurate.

#### Acceptance Criteria

1. WHEN the feature is complete, THE README.md SHALL document the new project structure, setup instructions, and how to run both the API_Server and Frontend
2. WHEN the feature is complete, THE agents.md file at `.kiro/steering/agents.md` SHALL be updated to reflect the new tech stack, architecture, and data storage approach
