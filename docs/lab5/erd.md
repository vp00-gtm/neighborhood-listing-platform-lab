# Lab 5 database design

## Entity relationship diagram

```text
auth.users 1 ───── 0..1 profiles
     │                         │
     │ 1                       │ 1
     └──── 0..many properties  └──── 0..many inquiries
                                      many ───── 1 properties

properties 1 ───── 0..many property_sponsors 0..many ───── 1 sponsors
```

`properties` and `sponsors` have a many-to-many relationship implemented by
`property_sponsors`. `profiles.id` is the same UUID as its `auth.users.id`.
Properties can exist without an owner, which supports the existing fictional
seed listings and preserves listings if an owner account is deleted.

## Tables and key fields

| Table | Primary key | Important fields and constraints |
| --- | --- | --- |
| `properties` | `property_id` (`text`) | Required text listing fields: title, street, city, two-letter state, five-digit ZIP, image path, image alt text, and source note. `price` is nonnegative `numeric(10,2)`; bedrooms is nonnegative `integer`; bathrooms is nonnegative `numeric(4,1)`; square feet is a positive `integer`; amenities is a constrained `text[]`. `owner_id` is nullable `uuid` referencing `auth.users.id` with `ON DELETE SET NULL`. `is_approved` is required `boolean`, default false. `created_at` and `updated_at` are required `timestamptz`, default now. |
| `sponsors` | `sponsor_id` (`text`) | Required text business name, HTTPS website, and controlled category. `is_active` is required `boolean`, default true. `created_at` and `updated_at` are required `timestamptz`, default now. |
| `property_sponsors` | (`property_id`, `sponsor_id`) | Both required `text` columns are foreign keys. The composite key prevents duplicate links. Deleting a property or sponsor cascades only to these join rows. |
| `profiles` | `id` (`uuid`) | Required FK to `auth.users.id` with `ON DELETE CASCADE`; `display_name` is optional text. `created_at` and `updated_at` are required `timestamptz`, default now. No user-editable role or administrator flag is stored here. |
| `inquiries` | `inquiry_id` (`uuid`) | Defaults to `gen_random_uuid()`. Required `property_id` and `profile_id` foreign keys, required non-empty `message` text limited to 4,000 characters, and required `created_at timestamptz` defaulting to now. Property deletion is restricted while inquiries exist; profile deletion cascades to its inquiries. |

All tables have row-level security enabled and forced. Public reads are limited
to approved properties and active sponsors. Owners can create and edit only
their own unapproved property drafts; approval and ownership columns are not
available for owner updates. Profiles and inquiries are private to the
authenticated profile. Inquiry creation is limited to approved properties.
No client-facing administrator policy exists: any future administrator action
must authenticate a trusted server-side identity before using a server-only
service-role credential.

## Deletion and privacy review

- Deleting an auth user cascades to their profile and inquiries. This removes
  that user's private inquiry messages along with the account.
- Deleting an auth user sets the property owner to null instead of deleting
  the property. An unapproved orphan stays hidden from the public and needs a
  trusted administrator to review.
- Deleting a property is restricted while inquiries reference it, avoiding
  accidental loss of inquiry history. Its sponsor links cascade if deletion is
  otherwise allowed.
- Deleting a sponsor removes its association rows but does not delete
  properties.
- Public SQL grants omit `owner_id`, profile data, and inquiries. The
  `is_approved` flag is granted for policy filtering, but RLS exposes it only
  on already-approved property rows. Authenticated users can read
  `owner_id` to evaluate their own-draft policy. The listing route must still
  select only the UI's required property columns.

The migration is a draft for review. It has not been applied to any database.
