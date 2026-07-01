// Environment configuration
// Supabase credentials for client-side access
// NVIDIA API key is now handled server-side in Supabase Edge Function

export const environment = {
  production: false,
  supabase: {
    url: 'https://kowgbcqwpavfziijgbbf.supabase.co',
    anonKey: 'sb_publishable_iyBOZ7vETXjHE53I8bkZ_Q_YsrsnWeO'
  }
  // Note: NVIDIA API key moved to Supabase Edge Function secrets
  // Set it via: supabase secrets set NVIDIA_API_KEY=your_key_here
};
