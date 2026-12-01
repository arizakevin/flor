import { usePreferences } from "@/lib/preferences";

/**
 * Parent-configured interaction limits (daily / hourly) and quiet hours.
 * Everything is local; there are no plans or accounts. A limit of null or 0
 * means unlimited.
 */
export const useParentalLimits = () => {
  const preferences = usePreferences();

  const getEffectiveDailyLimit = (): number | null =>
    preferences.maxInteractionsPerDay;

  const getEffectiveHourlyLimit = (): number | null =>
    preferences.maxInteractionsPerHour;

  const isDailyLimitReached = (): boolean => {
    const limit = getEffectiveDailyLimit();
    if (limit === null || limit <= 0) return false;
    return preferences.dailyInteractionCount >= limit;
  };

  const isHourlyLimitReached = (): boolean => {
    const limit = getEffectiveHourlyLimit();
    if (limit === null || limit <= 0) return false;
    return preferences.hourlyInteractionCount >= limit;
  };

  const isAnyLimitReached = (): boolean =>
    isDailyLimitReached() || isHourlyLimitReached();

  const getRemainingInteractions = () => {
    const dailyLimit = getEffectiveDailyLimit();
    const hourlyLimit = getEffectiveHourlyLimit();
    return {
      daily: dailyLimit
        ? Math.max(0, dailyLimit - preferences.dailyInteractionCount)
        : null,
      hourly: hourlyLimit
        ? Math.max(0, hourlyLimit - preferences.hourlyInteractionCount)
        : null,
    };
  };

  const isApproaching = (limit: number | null, count: number): boolean => {
    if (limit === null) return false;
    return count >= Math.ceil(limit * 0.8);
  };

  const isApproachingAnyLimit = (): boolean =>
    isApproaching(
      getEffectiveDailyLimit(),
      preferences.dailyInteractionCount
    ) ||
    isApproaching(
      getEffectiveHourlyLimit(),
      preferences.hourlyInteractionCount
    );

  const getLimitStatus = () => {
    const isQuietTime = preferences.isQuietTime();
    const anyLimitReached = isAnyLimitReached();
    return {
      isQuietTime,
      isAnyLimitReached: anyLimitReached,
      isApproachingAnyLimit: isApproachingAnyLimit(),
      isApproachingQuietHours: preferences.isApproachingQuietHours(),
      canInteract: !isQuietTime && !anyLimitReached,
      remainingInteractions: getRemainingInteractions(),
      effectiveDailyLimit: getEffectiveDailyLimit(),
      effectiveHourlyLimit: getEffectiveHourlyLimit(),
    };
  };

  return {
    getEffectiveDailyLimit,
    getEffectiveHourlyLimit,
    isDailyLimitReached,
    isHourlyLimitReached,
    isAnyLimitReached,
    isApproachingAnyLimit,
    getRemainingInteractions,
    getLimitStatus,
  };
};
