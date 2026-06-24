import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

const ExpoSecureStoreAdapter = Platform.OS === 'web'
  ? {
      getItem: (key: string) => Promise.resolve(localStorage.getItem(key)),
      setItem: (key: string, value: string) => Promise.resolve(localStorage.setItem(key, value)),
      removeItem: (key: string) => Promise.resolve(localStorage.removeItem(key)),
    }
  : {
      getItem: (key: string) => SecureStore.getItemAsync(key),
      setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
      removeItem: (key: string) => SecureStore.deleteItemAsync(key),
    };

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          name: string;
          email: string;
          phone: string;
          business: string;
          role: 'user' | 'admin';
          status: 'pending' | 'approved' | 'declined';
          business_id: string | null;
          logo_url: string | null;
          push_token: string | null;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['profiles']['Row'], 'created_at'>;
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>;
      };
      bank_details: {
        Row: {
          id: string;
          user_id: string;
          bank_name: string;
          account_holder: string;
          sort_code: string;
          account_number: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['bank_details']['Row'], 'id' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['bank_details']['Insert']>;
      };
      jobs: {
        Row: {
          id: string;
          user_id: string;
          client_name: string;
          client_email: string;
          client_phone: string;
          address: string;
          measures: any[];
          total_saving: number;
          commission: number;
          status: string;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['jobs']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['jobs']['Insert']>;
      };
      messages: {
        Row: {
          id: string;
          user_id: string | null;
          from_name: string;
          subject: string;
          body: string;
          read: boolean;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['messages']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['messages']['Insert']>;
      };
      time_slots: {
        Row: {
          id: string;
          date: string;
          day_label: string;
          time_label: string;
          available: boolean;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['time_slots']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['time_slots']['Insert']>;
      };
      invite_codes: {
        Row: {
          id: string;
          code: string;
          admin_id: string;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['invite_codes']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['invite_codes']['Insert']>;
      };
      bookings: {
        Row: {
          id: string;
          job_id: string;
          user_id: string;
          slot_id: string | null;
          booking_type: 'energy' | 'grant' | 'survey';
          client_name: string;
          client_email: string;
          client_phone: string;
          notes: string;
          status: 'pending' | 'confirmed' | 'cancelled';
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['bookings']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['bookings']['Insert']>;
      };
    };
  };
};
