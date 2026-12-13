import { z } from 'zod';

const pkPhoneRegex = /^(\+92[0-9]{10}|03[0-9]{9})$/;

export const pkPhoneSchema = z
  .string()
  .trim()
  .regex(pkPhoneRegex, 'Enter a valid Pakistani phone number (+923XXXXXXXXX or 03XXXXXXXXX)');

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const customerRegisterSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    email: z.string().trim().email('Enter a valid email address'),
    phone: pkPhoneSchema,
    city: z.string().min(2, 'Select your city'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

export const businessRegisterSchema = z
  .object({
    owner_name: z.string().trim().min(2, 'Owner name must be at least 2 characters'),
    business_name: z.string().trim().min(2, 'Business name must be at least 2 characters'),
    business_email: z.string().trim().email('Enter a valid business email'),
    phone: pkPhoneSchema,
    business_category: z.string().min(2, 'Select a business category'),
    city: z.string().min(2, 'Select a city'),
    area: z.string().trim().optional(),
    business_address: z.string().trim().min(5, 'Enter the complete street address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

export const foodListingSchema = z
  .object({
    title: z.string().trim().min(2, 'Food name is required'),
    category_id: z.string().uuid('Select a valid category'),
    listing_type: z.enum(['standard', 'surprise_box']),
    description: z.string().trim().min(10, 'Provide a helpful description (at least 10 characters)'),
    original_price_pkr: z.coerce.number().positive('Original price must be greater than 0'),
    discounted_price_pkr: z.coerce.number().positive('Discounted price must be greater than 0'),
    quantity_total: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
    ingredients: z.string().trim().min(3, 'Ingredients information is required for food safety'),
    allergens: z.array(z.string()).default([]),
    storage_instructions: z.string().trim().min(3, 'Storage instructions are required for food safety'),
    preparation_date: z.string().min(1, 'Preparation date & time is required'),
    expiry_date: z.string().min(1, 'Expiry / best-before date & time is required'),
    pickup_start_time: z.string().min(1, 'Pickup start time is required'),
    pickup_end_time: z.string().min(1, 'Pickup end time is required'),
    pickup_instructions: z.string().trim().optional(),
    status: z.enum(['draft', 'active']),
    // Surprise box optional fields
    box_name: z.string().trim().optional(),
    contents_note: z.string().trim().optional(),
    // Flash deal optional fields
    enable_flash_deal: z.boolean().optional(),
    flash_deal_title: z.string().trim().optional(),
    flash_price_pkr: z.coerce.number().optional(),
    flash_ends_at: z.string().optional(),
  })
  .refine((d) => d.discounted_price_pkr < d.original_price_pkr, {
    message: 'Discounted price must be lower than original price',
    path: ['discounted_price_pkr'],
  })
  .refine((d) => new Date(d.expiry_date) > new Date(d.preparation_date), {
    message: 'Expiry date must be after preparation date',
    path: ['expiry_date'],
  })
  .refine((d) => new Date(d.pickup_end_time) > new Date(d.pickup_start_time), {
    message: 'Pickup end time must be after pickup start time',
    path: ['pickup_end_time'],
  })
  .refine((d) => new Date(d.pickup_end_time) <= new Date(d.expiry_date), {
    message: 'Pickup window must end before or at the expiry date',
    path: ['pickup_end_time'],
  });

export const checkoutSchema = z.object({
  customer_name: z.string().trim().min(2, 'Full name is required'),
  customer_phone: pkPhoneSchema,
  customer_email: z.string().trim().email('Valid email is required'),
  payment_method: z.enum(['cash_on_pickup', 'jazzcash', 'easypaisa', 'online_payment']),
  notes: z.string().trim().max(400).optional(),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().optional(),
  subject: z.string().trim().min(3, 'Subject is required'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters'),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5, 'Please write at least 5 characters'),
});

export const complaintSchema = z.object({
  category: z.enum([
    'food_safety',
    'expired_food',
    'order_issue',
    'misleading_listing',
    'behavior',
    'other',
  ]),
  subject: z.string().trim().min(4, 'Subject is required'),
  description: z.string().trim().min(10, 'Please describe the issue in detail'),
});
