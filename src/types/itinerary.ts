export type StopCategory = 'Sightseeing' | 'Food' | 'Hotel' | 'Transport' | string;

export interface FoodOption { localPlaceId?:string; localQuery?:string; id:string; name:string; branch?:string; description?:string; image?:string; mapQuery:string; routes:TravelRoute[] }

export interface ItineraryStop {
  /** Local beta only: a selected Place ID and the user/AI-approved search query, not stored Places content. */
  localPlaceId?:string;
  localQuery?:string;
  foodOptions?: FoodOption[];
  selectedFoodOptionId?: string | null;
  id: string;
  time: string;
  title: string;
  category: StopCategory;
  description: string;
  image: string;
  /** Optional extra hosted image URLs for JSON import/export (not locally uploaded photos). */
  images?: string[];
  locationName: string;
  mapQuery: string;
  transitToNext: string;
  /** Optional validated manual scheduling inputs; not routing API durations. */
  schedule?: { departure?:boolean; durationMinutes?: number; travelFromPreviousMinutes?: number; fixedStart?: boolean; originalPlannedTime?:string; bufferMinutes?:number };
}

export interface OptionalEventGroup { eventIds: [string, string]; selectedEventId?: string | null }
export interface TravelRoute { fromEventId: string; toEventId: string; durationMinutes: number | null; transportMode?: string; transportModes?: string[]; notes?: string }

export interface ItineraryDay {
  /** Local preview retry intent: chosen transport modes, not Maps route content. */
  pendingRouteModes?: Record<string, "walking"|"mrt"|"car"|"taxi"|"charter">;
  optionalGroups?: OptionalEventGroup[];
  travelRoutes?: TravelRoute[];
  dayNumber: number;
  date: string;
  title: string;
  stops: ItineraryStop[];
}

export interface TripInfo {
  title: string;
  startDate: string;
  endDate: string;
  travelers: number;
  coverImage: string;
  currency: string;
}

export interface ItineraryData {
  trip: TripInfo;
  days: ItineraryDay[];
}
