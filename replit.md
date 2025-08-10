# replit.md

## Overview

This is a Daily Critical Items Tracking Web Application designed for management teams to track and discuss critical items across different departments and projects during daily lunch meetings. The application replicates an Excel-style workflow where critical items are managed with details like lead names, project information, completion status, criticality levels, and resource requirements. Items automatically carry forward to subsequent meetings if they remain pending, and the system includes email notifications with comprehensive form validation across all modules including completion date validation, email validation, and data integrity checks. The application now includes a comprehensive Meeting Summary feature with Excel-like grid display, CSV export functionality, and email distribution to selected team members.

## Recent Changes (August 10, 2025)

**Authentication System Simplified**
- Completely removed OTP requirement for login due to persistent timeout and session issues
- Implemented direct email/password authentication for streamlined user experience  
- Added deployment setup helpers to ensure user verification works in production
- Created Quick Login button for development environment access
- Fixed session persistence issues with proper cookie management

**User Interface Updates**
- Removed Quick Filters section from sidebar per user request
- Simplified authentication page with clean two-column layout
- Pre-filled login credentials for faster development testing
- Added deployment setup button to handle production authentication issues

**Current Status**
- Login and registration pages working with simplified OTP system
- Anyone can register with any email using default OTP "12345" 
- All user registrations stored in database with proper verification
- User credentials: abhishekt@revalsys.in / Abhi@hr123
- Authentication required for all application features
- Default OTP "12345" always accepted for any registration

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

**Frontend Architecture**
- React 18 with TypeScript for type safety and component-based development
- Wouter for lightweight client-side routing instead of React Router
- TanStack React Query for server state management and caching
- shadcn/ui components built on Radix UI primitives for consistent, accessible UI
- Tailwind CSS for utility-first styling with custom design tokens
- React Hook Form with Zod validation for form management

**Backend Architecture**
- Express.js server with TypeScript for API endpoints
- RESTful API design with proper HTTP status codes and error handling
- Modular route organization separating authentication, departments, projects, and critical items
- Storage abstraction layer using interfaces for database operations
- Session-based authentication with PostgreSQL session storage

**Authentication & Authorization**
- Replit Auth integration using OpenID Connect (OIDC) for seamless authentication
- Passport.js strategy for handling authentication flow
- Role-based access control with user roles (user, department_head, project_lead, management)
- Session management with secure cookies and automatic token refresh

**Database Design**
- PostgreSQL database with Drizzle ORM for type-safe database operations
- Neon serverless PostgreSQL for cloud hosting with connection pooling
- Normalized schema with separate tables for users, departments, projects, critical items, and email logs
- Foreign key relationships between projects and departments, critical items and projects
- Date-wise tracking with automatic carry-forward functionality for pending items

**Data Models**
- Users table with Replit Auth integration and role assignments
- Departments and Projects with hierarchical relationship
- Critical Items with comprehensive tracking fields (lead name, description, status, criticality, dates, resources)
- Email logs for audit trail of notifications sent
- Session storage for authentication state persistence

**External Integrations**
- Nodemailer for SMTP email sending with template support
- Email functionality for sending critical item summaries to selected employees
- Meeting Summary functionality with CSV export and HTML email templates
- Filtering capabilities by department, project, lead, criticality level, and date ranges

**Build & Development**
- Vite for fast development and production builds
- ESBuild for server-side bundling with ES modules
- TypeScript compilation with strict mode enabled
- Shared schema definitions between client and server for type consistency

## External Dependencies

**Database & ORM**
- @neondatabase/serverless - Serverless PostgreSQL client for cloud deployment
- drizzle-orm - Type-safe ORM with PostgreSQL dialect
- drizzle-kit - Database migration and schema management tools

**Authentication**
- openid-client - OpenID Connect client for Replit Auth
- passport - Authentication middleware for Express
- connect-pg-simple - PostgreSQL session store for Express sessions

**Email Services**
- nodemailer - SMTP email sending with template support
- @types/nodemailer - TypeScript definitions for email functionality

**UI Components & Styling**
- @radix-ui/* packages - Accessible component primitives (dialogs, dropdowns, forms, etc.)
- tailwindcss - Utility-first CSS framework
- class-variance-authority - Type-safe variant management for components
- lucide-react - Icon library for consistent iconography

**State Management & Forms**
- @tanstack/react-query - Server state management with caching and synchronization
- react-hook-form - Performant form library with minimal re-renders
- @hookform/resolvers - Form validation resolvers
- zod - Runtime type validation and schema parsing

**Development Tools**
- typescript - Static type checking
- vite - Fast build tool and development server
- @vitejs/plugin-react - React support for Vite
- tsx - TypeScript execution for development server