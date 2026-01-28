// Environment configuration
// Supabase credentials for client-side access
// Gemini API key is now handled server-side in Supabase Edge Function

export const environment = {
  production: false,
  supabase: {
    url: 'https://tyezxnwussfrsxxziuhq.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR5ZXp4bnd1c3NmcnN4eHppdWhxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc5Mzg4MjcsImV4cCI6MjA4MzUxNDgyN30.peoWCpfR34gxuLHKK2GaTCVutfHQSqtPDDuwtkYn0RI'
  }
  // Note: Gemini API key moved to Supabase Edge Function secrets
  // Set it via: supabase secrets set GEMINI_API_KEY=your_key_here
};
