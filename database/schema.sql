-- Aktifkan ekstensi UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Tabel public.users
CREATE TABLE public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR NOT NULL UNIQUE,
    password_hash VARCHAR NOT NULL,
    full_name VARCHAR NOT NULL,
    role VARCHAR NOT NULL CHECK (role IN ('ADMIN', 'USER')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel public.equipments
CREATE TABLE public.equipments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR NOT NULL,
    category VARCHAR NOT NULL,
    description TEXT NULL,
    total_stock INT NOT NULL CHECK (total_stock >= 0),
    available_stock INT NOT NULL CHECK (available_stock >= 0),
    condition VARCHAR NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel public.loan_requests
CREATE TABLE public.loan_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    equipment_id UUID NOT NULL REFERENCES public.equipments(id) ON DELETE RESTRICT,
    event_name VARCHAR NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    borrow_date DATE NOT NULL,
    return_date DATE NOT NULL CHECK (return_date >= borrow_date),
    permit_file_path TEXT NOT NULL,
    status VARCHAR NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'RETURNED')),
    approved_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabel public.return_verifications
CREATE TABLE public.return_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_request_id UUID NOT NULL UNIQUE REFERENCES public.loan_requests(id) ON DELETE CASCADE,
    verified_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    actual_return_date DATE NOT NULL,
    return_condition VARCHAR NOT NULL,
    notes TEXT NULL,
    proof_photo_path TEXT NULL,
    verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);