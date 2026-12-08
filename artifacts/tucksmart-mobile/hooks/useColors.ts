import colors from '@/constants/colors';

/** TuckSmart's POS screens use the consistent green-and-white palette. */
export function useColors() {
  return { ...colors.light, radius: colors.radius };
}
