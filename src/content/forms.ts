import { CORE_FIELD_IDS } from '@/lib/forms/contract';
import type { FormDefinition, FormKey } from './schema';

/**
 * The two lead forms found on the original site (GoHighLevel forms), recreated with
 * stable field ids. Options were taken from the forms' embedded field definitions
 * (picklistOptions) in the archived pages.
 */
const SERVICE_OPTIONS = ['House Wash', 'Driveway/Sidewalk', 'Roof Cleaning', 'Deck/Fence', 'Commercial Property', 'Other (Short Answer)'];
const CONTACT_METHOD_OPTIONS = ['Call', 'Email', 'Text'];
const REFERRAL_OPTIONS = ['Google Search', 'Facebook Ad', 'Referral', 'Repeat Customer', 'Other'];
const PROPERTY_TYPE_OPTIONS = ['Residential', 'Commercial', 'Other'];

export const DEFAULT_SUCCESS_MESSAGE = 'Thanks! We got your request and will be in touch shortly.';

export const FORM_KEYS: FormKey[] = ['quick_quote', 'free_quote'];

export const seedForms: Record<FormKey, FormDefinition> = {
  /** Embedded on Home, Residential, Commercial and About Us. */
  quick_quote: {
    formName: 'Quick Quote',
    submitLabel: 'Get in touch TODAY!',
    successMessage: DEFAULT_SUCCESS_MESSAGE,
    fields: [
      { id: CORE_FIELD_IDS.name, type: 'text', label: 'Full Name', placeholder: 'Name or Company Name', required: true, enabled: true, width: 'half' },
      { id: CORE_FIELD_IDS.phone, type: 'tel', label: 'Phone Number', placeholder: 'Phone #', required: true, enabled: true, width: 'half' },
      { id: CORE_FIELD_IDS.email, type: 'email', label: 'Email', placeholder: 'Email', required: true, enabled: true, width: 'half' },
      { id: 'contact_method', type: 'checkboxes', label: 'Best way to contact you?', required: false, enabled: true, width: 'half', options: CONTACT_METHOD_OPTIONS },
      { id: CORE_FIELD_IDS.service, type: 'multiselect', label: 'Service Details', required: false, enabled: true, width: 'half', options: SERVICE_OPTIONS },
      { id: 'referral_source', type: 'select', label: 'How did you hear about us?', required: false, enabled: true, width: 'half', options: REFERRAL_OPTIONS },
      { id: CORE_FIELD_IDS.message, type: 'textarea', label: 'Tell us more...', placeholder: 'How can we help you?', required: false, enabled: true, width: 'full' },
    ],
  },
  /** The full quote form on /contact-us. */
  free_quote: {
    formName: 'Free Quote',
    submitLabel: 'Get a FREE Quote!',
    successMessage: DEFAULT_SUCCESS_MESSAGE,
    fields: [
      { id: CORE_FIELD_IDS.name, type: 'text', label: 'Full Name or Company Name', placeholder: 'Full Name', required: true, enabled: true, width: 'full' },
      { id: CORE_FIELD_IDS.phone, type: 'tel', label: 'Phone Number', placeholder: 'Phone #', required: true, enabled: true, width: 'full' },
      { id: CORE_FIELD_IDS.email, type: 'email', label: 'Email', placeholder: 'Email', required: true, enabled: true, width: 'full' },
      { id: CORE_FIELD_IDS.address, type: 'text', label: 'Street Address', placeholder: 'Address', required: false, enabled: true, width: 'full' },
      { id: 'country', type: 'select', label: 'Country', placeholder: 'Country', required: false, enabled: true, width: 'half', options: ['United States'] },
      { id: 'city', type: 'text', label: 'City', placeholder: 'City', required: false, enabled: true, width: 'half' },
      { id: 'state', type: 'text', label: 'State', placeholder: 'State', required: false, enabled: true, width: 'half' },
      { id: 'postal_code', type: 'text', label: 'Postal code', placeholder: 'Postal Code', required: false, enabled: true, width: 'half' },
      { id: CORE_FIELD_IDS.service, type: 'multiselect', label: 'Service Details (Select all that apply)', placeholder: 'What do you need cleaned?', required: false, enabled: true, width: 'full', options: SERVICE_OPTIONS },
      { id: 'property_type', type: 'select', label: 'Property Type?', required: false, enabled: true, width: 'full', options: PROPERTY_TYPE_OPTIONS },
      { id: 'contact_method', type: 'checkboxes', label: 'Best way to contact you?', required: false, enabled: true, width: 'full', options: CONTACT_METHOD_OPTIONS },
      { id: 'referral_source', type: 'select', label: 'How did you hear about us?', required: false, enabled: true, width: 'full', options: REFERRAL_OPTIONS },
      {
        id: 'photos', type: 'file', label: 'Upload Photos (Optional, but Recommended)', required: false, enabled: true, width: 'full', maxFiles: 10,
        accept: 'image/*,application/pdf',
        placeholder: 'Add up to 10 photos here to qualify for a same-day ballpark quote.',
        help: 'Add a few pictures of the areas you want cleaned. This helps us provide a rough ballpark quote during your first call—fast, simple, and without needing to schedule an in-person visit. Note: This isn’t a final price—just a helpful estimate to see if we’re in the same ballpark.',
      },
      { id: CORE_FIELD_IDS.message, type: 'textarea', label: 'Tell us more...', placeholder: 'Let us know any additional details you want to share', required: false, enabled: true, width: 'full' },
    ],
  },
};

export const MAX_UPLOAD_FILES = 10;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const UPLOAD_ACCEPT = 'image/*,application/pdf';
