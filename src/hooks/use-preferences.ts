import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  usePreferences as useLocalPreferences,
  PreferencesState,
} from "@/lib/preferences";

export type Language = "en" | "es";

interface UserPreferences {
  id: string;
  name?: string;
  language?: Language;
  favoriteTopics?: string[];
  lastInteractionTime?: Date;
  created_at?: Date;
  updated_at?: Date;
}

export function usePreferences() {
  return useLocalPreferences();
}
