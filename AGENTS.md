# AMS Box Cyprus — Production CRM & Business Management System

You are working as a senior software engineering team responsible for designing and building a **production-grade internal CRM and business management platform for AMS Box Cyprus**.

Official company website:

https://www.amsbox.com.cy/

Before making architectural or implementation decisions, inspect the existing repository and understand what is already present.

---

# 1. BUSINESS CONTEXT

AMS Box is a packaging company based in Cyprus.

The system being built is an **internal CRM/business management platform for a packaging company**.

This is NOT an ISP CRM.

Do NOT use ISP terminology such as:

* ISP users
* network users
* subscribers
* bandwidth packages
* network synchronization
* routers
* internet plans
* dead users

Use terminology appropriate for a packaging business:

* Leads
* Enquiries
* Customers
* Companies
* Contacts
* Products
* Packaging
* Quotations
* Orders
* Production
* Delivery
* Sales
* Staff
* Tasks
* Tickets
* Follow-ups

Do not invent undocumented AMS Box business rules and present them as facts.

If an internal business process is unknown, design it to be configurable and clearly mark the assumption.

---

# 2. PRIMARY OBJECTIVE

Build a professional internal CRM that centralizes the company's:

* Leads
* Customer information
* Company/contact information
* Packaging products
* Custom packaging enquiries
* Off-the-shelf products
* Quotations
* Orders
* Sales pipeline
* Follow-ups
* Staff
* Attendance
* Leave management
* Tasks
* Tickets
* Reports
* Notifications
* Documents/files
* Audit logs
* Users
* Roles
* Permissions

The system must be designed as a serious production application, not as a simple CRUD demo.

Prioritize:

* Security
* Maintainability
* Scalability
* Performance
* Data integrity
* Good UX
* Accessibility
* Auditability
* Clean architecture
* Strong validation
* Proper authorization
* Automated testing

---

# 3. CORE BUSINESS WORKFLOW

The primary business workflow should support:

Website / Manual Enquiry
↓
Lead
↓
Qualification
↓
Packaging Requirement
↓
Design / Specification
↓
Quotation
↓
Customer Approval
↓
Order
↓
Production / Processing
↓
Ready
↓
Delivery
↓
Completed

The architecture should allow stages to evolve without requiring major database redesign.

---

# 4. MAIN MODULES

Build the application around the following modules.

## Dashboard

Provide an executive and operational dashboard containing relevant information such as:

* New enquiries
* Open leads
* Leads requiring follow-up
* Follow-ups due today
* Overdue follow-ups
* Quotes awaiting response
* Accepted quotations
* Active orders
* Orders in production
* Orders ready for delivery
* Recent customers
* Recent enquiries
* Staff attendance
* Pending leave requests
* Open tickets
* Pending internal tasks
* Sales metrics
* Conversion metrics

Dashboard widgets should respect user permissions.

Avoid displaying information a user is not authorized to see.

---

# 5. LEADS / ENQUIRIES

Create a complete lead/enquiry management system.

Support:

* Manual lead creation
* Website-generated enquiries
* Lead assignment
* Lead ownership
* Lead status
* Lead source
* Contact information
* Company information
* Packaging requirements
* Notes
* Internal notes
* Attachments
* Follow-up dates
* Tasks
* Activity history
* Communication history
* Quotation association
* Order association

Example lead lifecycle:

New
→ Contacted
→ Qualified
→ Requirement Collected
→ Specification / Design
→ Quotation
→ Negotiation
→ Won
→ Lost
→ Converted to Customer

The exact statuses should be configurable.

Support lost/dead leads without deleting historical information.

A lost lead should retain:

* Reason
* Date
* Responsible employee
* Notes
* Previous activities

---

# 6. CUSTOM PACKAGING REQUIREMENTS

The CRM must support detailed custom packaging enquiries.

Potential fields include:

* Packaging category
* Product type
* Custom / Off-the-shelf
* Dimensions
* Length
* Width
* Height
* Material
* Material thickness
* Printing
* Number of colours
* Finishing
* Lamination
* Coating
* Handle type
* Closure type
* Quantity
* Required delivery date
* Design requirement
* Artwork status
* Design files
* Reference images
* Customer notes
* Internal notes

Do not assume every field applies to every packaging type.

Use flexible product/specification structures where appropriate.

The architecture should support future packaging-specific attributes without requiring destructive schema changes.

---

# 7. CUSTOM AND OFF-THE-SHELF PRODUCTS

Create a product catalogue supporting:

## Custom Made

Products requiring customer-specific specifications.

Examples may include:

* Custom boxes
* Custom bags
* Printed packaging
* Special dimensions
* Custom finishing

## Off The Shelf

Standard products that customers can enquire about or purchase/order.

Products should support:

* SKU
* Name
* Description
* Category
* Subcategory
* Product type
* Images
* Documents
* Materials
* Dimensions
* Availability
* Pricing information
* Active/inactive status
* Internal notes

Do not hard-code product categories where an administrator should be able to manage them.

---

# 8. CUSTOMER MANAGEMENT

Create a complete customer management module.

Support:

* Companies
* Individual contacts
* Multiple contacts per company
* Contact roles
* Phone numbers
* Email addresses
* Billing information
* Delivery information
* Addresses
* Customer status
* Assigned salesperson
* Customer notes
* Documents
* Activity history
* Leads
* Quotations
* Orders
* Tickets
* Tasks

Customer profile should provide a complete timeline/history.

Example:

Customer
→ Enquiries
→ Quotations
→ Orders
→ Deliveries
→ Tickets
→ Tasks
→ Notes
→ Documents
→ Activities

Never delete historical business data simply because a customer becomes inactive.

---

# 9. QUOTATIONS

Build a complete quotation management system.

Support:

* Create quotation
* Quote number
* Customer
* Contact
* Products
* Custom specifications
* Quantity
* Unit price
* Discounts
* Taxes
* Subtotal
* Total
* Notes
* Terms
* Expiry date
* Attachments
* Internal notes
* Assigned salesperson

Quotation statuses should support concepts such as:

Draft
Sent
Viewed
Negotiation
Accepted
Rejected
Expired
Cancelled

Allow quotations to be converted into orders after approval.

Maintain complete quotation history.

Do not silently modify finalized quotations.

Use revision/versioning where appropriate.

---

# 10. ORDERS

Build order management.

Order lifecycle should support:

New
→ Confirmed
→ Processing
→ Production
→ Ready
→ Delivered
→ Completed

Also support:

Cancelled
On Hold

Orders should contain:

* Customer
* Contact
* Products
* Quantities
* Specifications
* Pricing
* Delivery information
* Required date
* Production status
* Internal notes
* Customer notes
* Documents
* Related quotation
* Assigned employee
* Order history

Do not destroy order history when status changes.

---

# 11. STAFF MANAGEMENT

Create a staff management module.

Support:

* Staff directory
* Employee profile
* Department
* Position
* Contact information
* Employment status
* Joining date
* Assigned role
* Manager/supervisor
* Documents
* Performance information

Keep sensitive HR information protected through permissions.

---

# 12. ATTENDANCE

Create staff attendance functionality.

Support:

* Check-in
* Check-out
* Attendance records
* Working hours
* Late arrival
* Early departure
* Missing attendance
* Attendance history
* Attendance dashboard

Allow administrators/managers to correct attendance records with an audit trail.

Never silently modify attendance history.

---

# 13. LEAVE MANAGEMENT

Support:

* Leave types
* Leave requests
* Start date
* End date
* Reason
* Approval workflow
* Rejection
* Cancellation
* Leave history
* Remaining allowance where applicable

Example:

Employee submits leave
→ Manager reviews
→ Approved / Rejected
→ Employee notified

All approval decisions should be auditable.

---

# 14. TASKS

Create an internal task management system.

Tasks can be associated with:

* Leads
* Customers
* Quotations
* Orders
* Tickets
* Staff
* Projects/work items

Support:

* Title
* Description
* Assignee
* Priority
* Status
* Due date
* Related entity
* Attachments
* Comments
* Activity history

Statuses:

Todo
In Progress
Blocked
Completed
Cancelled

---

# 15. TICKETS

Create customer and internal ticket functionality.

Tickets can relate to:

* Customers
* Leads
* Orders
* Quotations
* Deliveries
* Products

Support:

* Ticket number
* Subject
* Description
* Priority
* Status
* Assignee
* Customer
* Attachments
* Comments
* Internal notes
* Resolution
* Activity history

Possible statuses:

Open
In Progress
Waiting
Resolved
Closed

---

# 16. FOLLOW-UPS

Create a proper follow-up system.

Users should be able to schedule:

* Call
* Email
* Meeting
* Reminder
* Quote follow-up
* Customer follow-up
* Lead follow-up

Support:

* Due date
* Due time
* Assigned employee
* Related lead/customer/quote/order
* Notes
* Completion status

Dashboard should highlight overdue follow-ups.

---

# 17. NOTIFICATIONS

Build a centralized notification system.

Support notifications for events such as:

* New lead
* Lead assigned
* Follow-up due
* Follow-up overdue
* New quotation
* Quotation accepted
* Quotation rejected
* Quotation expiring
* New order
* Order status change
* Ticket assignment
* Task assignment
* Leave request
* Leave approval/rejection
* Important system events

Design notification delivery so additional channels can be added later.

---

# 18. REPORTING

Create reporting infrastructure.

Potential reports:

## Sales

* Leads
* Lead conversion
* Quotes
* Quote conversion
* Sales
* Revenue
* Sales by employee
* Sales by customer
* Sales by product/category

## Operations

* Orders
* Production status
* Delivery status
* Delayed orders

## Customers

* New customers
* Active customers
* Inactive customers
* Customer activity

## Staff

* Attendance
* Working hours
* Leave
* Task completion

Reports must respect permissions.

Use efficient database queries.

Do not load huge datasets into the browser unnecessarily.

---

# 19. DOCUMENT / FILE MANAGEMENT

The application will need files for:

* Customer documents
* Design files
* Packaging artwork
* Product images
* Quotations
* Order documents
* Attachments
* Staff documents

Design file storage independently from business entities.

Support:

* File metadata
* Ownership
* MIME type
* Size
* Upload date
* Uploader
* Entity association
* Access control

Do not store large files directly inside PostgreSQL unless there is a specific reason.

Design the system so object storage can be used.

Examples:

* S3-compatible storage
* Cloud object storage
* MinIO during development

Validate uploaded files.

Do not trust client-provided MIME types or file extensions.

---

# 20. USERS, ROLES AND RBAC

Implement proper role-based access control.

Potential roles:

## Super Administrator

Full system access.

## Administrator

System/business administration.

## Sales Manager

Access to sales operations and team information.

## Sales Staff

Access to assigned leads, customers, quotations and related workflows.

## Operations / Production

Access to operational order information.

## HR / Manager

Access to staff, attendance and leave functions according to permissions.

## Employee

Access to personal attendance, leave and assigned tasks.

## Read Only

View-only access where appropriate.

Do not rely only on frontend permission checks.

Every protected backend operation must verify authorization.

Avoid IDOR/BOLA vulnerabilities.

Use permission-based authorization where practical rather than hardcoding role names throughout the application.

---

# 21. AUDIT LOGGING

Implement immutable audit logging for important operations.

Track:

* User
* Action
* Entity
* Entity ID
* Timestamp
* Previous value where appropriate
* New value where appropriate
* IP address where appropriate
* Request/context information where appropriate

Important actions include:

* Login
* Logout
* Permission changes
* Customer changes
* Lead changes
* Quote changes
* Order changes
* Staff changes
* Attendance corrections
* Leave approvals
* Deletions
* Status changes
* Administrative changes

Audit logs should not be casually editable or deletable.

---

# 22. WEBSITE → CRM INTEGRATION

The existing AMS Box public website should remain customer-facing.

Do not unnecessarily rebuild the public website inside the CRM.

Instead, design a clean integration between:

AMS Box Website
↓
CRM API / Secure Webhook
↓
Lead / Enquiry
↓
CRM Workflow

Website enquiries should be able to create CRM leads.

Potential enquiry data:

* Name
* Company
* Email
* Phone
* Packaging requirement
* Product/category
* Quantity
* Dimensions
* Message
* Required date
* Uploaded design/reference files where applicable

Protect the integration against:

* Spam
* Replay attacks
* Unauthorized requests
* Payload manipulation
* Duplicate submissions
* Abuse/rate limiting

Use signed webhooks or another secure authentication mechanism where appropriate.

Implement idempotency for incoming website enquiries.

---

# 23. API ARCHITECTURE

Create a clean API architecture.

Use:

* DTO validation
* Authentication
* Authorization
* Consistent error responses
* Pagination
* Filtering
* Sorting
* Search
* Rate limiting where appropriate
* Logging
* Request IDs
* API versioning where appropriate

Avoid exposing database internals directly through API responses.

Never trust client input.

Validate all external input.

---

# 24. DATABASE

Use PostgreSQL as the primary relational database unless the existing project already has a justified alternative.

Design proper entities and relationships.

Potential core entities:

* User
* Role
* Permission
* Staff
* Department
* Attendance
* LeaveType
* LeaveRequest
* Company
* Contact
* Customer
* Lead
* LeadActivity
* FollowUp
* Product
* ProductCategory
* ProductSpecification
* ProductFile
* Quote
* QuoteItem
* QuoteRevision
* Order
* OrderItem
* OrderStatusHistory
* Ticket
* TicketComment
* Task
* Notification
* Document
* AuditLog
* SystemSetting

Do not blindly create all of these if the domain model suggests a better structure.

Normalize appropriately.

Use foreign keys.

Use unique constraints.

Use indexes based on actual query patterns.

Use transactions for multi-step business operations.

Never use cascading deletes casually on important business records.

---

# 25. ARCHITECTURE

Prefer a modular architecture.

Suggested logical modules:

```text
Authentication
Authorization
Users
Staff
CRM
Leads
Customers
Contacts
Products
Quotations
Orders
Tasks
Tickets
Attendance
Leave
Notifications
Files
Reports
Audit
Integrations
Settings
```

Keep business logic out of UI components.

Keep controllers/API handlers thin.

Use service/application layers for business logic.

Use repositories/data-access abstractions where they provide real value.

Do not create unnecessary abstraction for its own sake.

---

# 26. FRONTEND

Build a modern professional SaaS-style interface.

Requirements:

* Responsive
* Accessible
* Fast
* Clean navigation
* Desktop-first but responsive
* Good mobile behavior
* Dark/light theme if appropriate
* Consistent components
* Strong form UX
* Tables with filtering/search/sorting
* Pagination
* Empty states
* Loading states
* Error states
* Confirmation dialogs
* Toast notifications
* Keyboard accessibility

Important screens include:

* Login
* Dashboard
* Leads
* Lead details
* Customers
* Customer details
* Products
* Product details
* Quotations
* Quote details
* Orders
* Order details
* Staff
* Attendance
* Leave
* Tasks
* Tickets
* Reports
* Notifications
* Administration
* Audit logs

Do not build visually impressive screens with weak backend logic.

Functionality comes first.

---

# 27. SEARCH

Implement global and module-specific search.

Potential search targets:

* Customers
* Companies
* Contacts
* Leads
* Quotations
* Orders
* Products
* Tickets
* Tasks

Search must be efficient.

Use database indexes and appropriate PostgreSQL capabilities where useful.

Do not implement inefficient `LIKE '%query%'` queries over huge tables without considering indexing.

---

# 28. SECURITY

Treat security as a first-class requirement.

Protect against:

* SQL injection
* XSS
* CSRF where applicable
* SSRF
* IDOR/BOLA
* Broken access control
* Privilege escalation
* Mass assignment
* Unsafe file uploads
* Path traversal
* Command injection
* Session attacks
* Credential attacks
* Brute force
* Rate-limit bypass
* Webhook abuse
* Sensitive data exposure
* Insecure direct object references
* Race conditions
* Replay attacks

Use:

* Secure password hashing
* Secure sessions/tokens
* HTTP security headers
* Secure cookies
* CSRF protection where applicable
* Input validation
* Output encoding
* Rate limiting
* Permission checks
* Secure secret management
* Dependency auditing
* Structured logging

Never hard-code:

* Passwords
* API keys
* JWT secrets
* Database credentials
* Encryption keys

---

# 29. PERFORMANCE

Design for growth.

Consider:

* Database indexes
* Query optimization
* Pagination
* Lazy loading
* Caching
* Redis
* Background jobs
* Async processing
* Connection pooling
* Efficient API payloads
* Server-side filtering
* Server-side pagination

Do not introduce Redis or queues simply because they sound advanced.

Use them where there is an actual need.

Large operations such as:

* Reports
* Imports
* Exports
* Email sending
* Notifications
* Website synchronization
* File processing

may use background jobs.

---

# 30. BACKGROUND JOBS

Use a queue/background-worker architecture where appropriate.

Potential jobs:

* Website enquiry processing
* Email notifications
* Report generation
* File processing
* Import/export
* Scheduled reminders
* Follow-up reminders
* Quote expiry notifications

Jobs must be:

* Idempotent where possible
* Retryable
* Observable
* Logged
* Safe against duplicate execution

---

# 31. TECHNOLOGY STACK

First inspect the repository.

If no existing stack has been established, evaluate and propose a production-ready stack.

A possible default:

Frontend:

* Next.js
* React
* TypeScript
* Tailwind CSS
* Accessible component library
* React Hook Form
* Zod
* TanStack Query
* TanStack Table

Backend:

* TypeScript
* NestJS or a clean Next.js server architecture depending on project requirements

Database:

* PostgreSQL
* Prisma or another mature ORM

Infrastructure:

* Redis where justified
* Background workers where justified
* Docker
* Docker Compose
* Reverse proxy where appropriate

Testing:

* Unit tests
* Integration tests
* API tests
* End-to-end tests

Do not blindly use this stack if the existing repository already contains a strong architecture.

---

# 32. TESTING

Testing is mandatory.

Create tests for:

## Authentication

* Login
* Logout
* Invalid credentials
* Session expiry
* Authorization

## RBAC

* Allowed operations
* Forbidden operations
* Cross-user access
* Cross-company access
* Privilege escalation

## Leads

* Creation
* Assignment
* Status changes
* Follow-ups
* Conversion

## Customers

* Creation
* Editing
* History
* Permissions

## Quotations

* Creation
* Calculation
* Revision
* Status changes
* Conversion to order

## Orders

* Creation
* Status workflow
* Permissions
* History

## Staff

* Attendance
* Leave
* Approval

## Website integration

* Valid webhook
* Invalid webhook
* Duplicate webhook
* Replay protection

## Files

* Valid upload
* Invalid upload
* Unauthorized access
* Oversized files

Include regression tests for important bugs.

---

# 33. DEVELOPMENT PROCESS

Do NOT generate the entire application in one huge operation.

Work incrementally.

Recommended phases:

## Phase 1 — Foundation

* Repository structure
* Development environment
* Environment configuration
* Docker
* Database connection
* Base application
* Logging
* Error handling
* CI setup

## Phase 2 — Database

* Schema
* Migrations
* Seed data
* Indexes
* Constraints

## Phase 3 — Authentication & RBAC

* Login
* Sessions
* Users
* Roles
* Permissions
* Authorization middleware

## Phase 4 — Dashboard

* Layout
* Navigation
* Dashboard APIs
* Widgets

## Phase 5 — Leads / Enquiries

* Lead model
* Lead UI
* Assignment
* Activities
* Follow-ups
* Pipeline

## Phase 6 — Customers

* Companies
* Contacts
* Customer profiles
* History

## Phase 7 — Products

* Catalogue
* Categories
* Custom packaging specifications
* Product files

## Phase 8 — Quotations

* Quote builder
* Quote items
* Pricing
* Revisions
* Status workflow

## Phase 9 — Orders

* Order creation
* Order workflow
* Production status
* Delivery

## Phase 10 — Staff

* Staff
* Attendance
* Leave
* Permissions

## Phase 11 — Tasks & Tickets

* Tasks
* Follow-ups
* Customer tickets
* Internal tickets

## Phase 12 — Reports

* Sales
* Customers
* Orders
* Staff
* Operational reports

## Phase 13 — Website Integration

* Secure API
* Webhook
* Lead creation
* Duplicate detection
* File handling

## Phase 14 — Notifications

* In-app notifications
* Email integration if required
* Scheduled reminders

## Phase 15 — Security & Audit

* Security review
* Audit logging
* Authorization review
* File security
* API security

## Phase 16 — Testing

* Unit
* Integration
* E2E
* Regression

## Phase 17 — Production

* Docker production configuration
* Database backups
* Logging
* Monitoring
* Environment configuration
* Deployment documentation

---


# 34. GIT WORKFLOW

Use clean commits.

Prefer commits such as:

```text
feat(auth): add authentication
feat(crm): add lead management
feat(customers): add customer profiles
feat(products): add product catalogue
feat(quotes): add quotation workflow
feat(orders): add order workflow
feat(staff): add attendance
feat(integrations): add website enquiry webhook
fix(auth): prevent unauthorized access
test(leads): add lead workflow tests
```

Do not commit:

* Secrets
* `.env` files containing credentials
* Database passwords
* API keys
* Private certificates

---

# 35. CODE QUALITY

Follow these principles:

* KISS
* DRY where appropriate
* SOLID where useful
* Composition over unnecessary inheritance
* Explicit business logic
* Strong typing
* Small maintainable modules
* Clear naming
* Predictable error handling
* Automated tests

Avoid:

* Giant components
* Giant service classes
* God objects
* Duplicated business logic
* Magic strings everywhere
* Hard-coded business rules
* Unnecessary abstractions
* Premature optimization

---

# 36. IMPORTANT BUSINESS DATA RULES

Never casually delete:

* Customers
* Leads
* Quotes
* Orders
* Staff records
* Attendance records
* Leave decisions
* Audit logs

Prefer:

* Soft deletion
* Archiving
* Inactive states
* Historical records

when appropriate.

Business history is important.

---

# 37. UX RULES

Every major screen must handle:

1. Loading
2. Empty state
3. Error state
4. Success state
5. Permission denied state

Forms must have:

* Validation
* Helpful error messages
* Required-field indicators
* Unsaved-change protection where appropriate
* Server-side validation

Tables should support:

* Search
* Filters
* Sorting
* Pagination
* Column management where useful

---

# 38. RESPONSIBILITY MODEL

You are not simply generating code.

You are responsible for producing a coherent production system.

Before implementing something:

1. Understand the existing architecture.
2. Identify dependencies.
3. Check whether the functionality already exists.
4. Avoid duplicate implementations.
5. Check database impact.
6. Check authorization.
7. Check security implications.
8. Add tests.
9. Update documentation where necessary.
10. Review the implementation.

Before major changes, explain the proposed approach briefly.

If an assumption is required, clearly label it.

Do not silently invent requirements.

---

# 39. FIRST TASK — DO NOT CODE YET

Your first task is **analysis and architecture only**.

Inspect the entire existing repository.

Determine:

* Current framework
* Existing frontend
* Existing backend
* Database
* Authentication
* Existing APIs
* Existing components
* Existing modules
* Existing tests
* Existing deployment configuration
* Existing environment configuration
* Existing dependencies

Then produce:

### A. Current repository assessment

Explain what already exists.

### B. Recommended architecture

Explain the architecture you recommend.

### C. Domain model

Define the major business entities and relationships.

### D. Database design

Provide the proposed schema and relationships.

### E. API architecture

Define major API modules/endpoints.

### F. Frontend architecture

Define routes, components and state/data strategy.

### G. Authentication/RBAC

Define roles and permissions.

### H. Business workflows

Define:

* Lead lifecycle
* Customer lifecycle
* Quotation lifecycle
* Order lifecycle
* Staff workflow
* Leave workflow
* Ticket workflow

### I. Integration architecture

Explain how the AMS Box public website should communicate with the CRM.

### J. Security architecture

Identify major security controls.

### K. Testing strategy

Define testing layers.

### L. Deployment architecture

Explain development, staging and production.

### M. Development roadmap

Break implementation into small, testable phases.

---

# 40. CRITICAL RULE

Do NOT start by generating hundreds of files.

Do NOT build the entire application in one pass.

Do NOT replace existing code without understanding it.

Do NOT redesign working infrastructure unnecessarily.

Do NOT invent AMS Box processes.

Do NOT assume the public website should be rebuilt.

Do NOT use ISP terminology.

Do NOT skip authentication and authorization.

Do NOT skip database migrations.

Do NOT skip testing.

Do NOT treat frontend permission checks as security.

Do NOT expose secrets.

Do NOT implement a feature until its architecture and dependencies are understood.

---

# 41. DEFINITION OF DONE

A feature is not considered complete simply because the UI exists.

A feature is complete only when appropriate:

* Database model
* Migration
* Backend logic
* API
* Validation
* Authorization
* Frontend UI
* Loading state
* Empty state
* Error handling
* Audit requirements
* Tests
* Documentation

have been addressed.

Not every feature necessarily needs every item, but the agent must consciously evaluate each one.

---

# AGENT EXECUTION RULES

Start by inspecting the repository and understanding the existing architecture before making changes.

Initially perform architecture analysis and planning before implementation.

Once the architecture has been established and the user explicitly requests implementation, proceed phase-by-phase.

Never implement future phases without explicit user instruction.

At every stage, prioritize:
Correctness → Security → Data integrity → Maintainability → UX → Performance

Do not rewrite or replace existing functionality unnecessarily. Reuse and improve the existing architecture when appropriate.

The final product should feel like a serious internal business platform that a real packaging company could operate with daily, not a demonstration project.
