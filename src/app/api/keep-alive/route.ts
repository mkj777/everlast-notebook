import { handleSchedule } from "@vercel/schedules";
import { touchDatabase } from "@/modules/notebooks/infrastructure/supabase-keep-alive";

/**
 * Supabase pausiert Gratis-Projekte nach sieben Tagen mit wenig Aktivität. Deshalb fragt Vercel hier
 * mehrmals am Tag die Datenbank ab, der Zeitplan steht in vercel.json.
 *
 * Der Auslöser dort macht die Funktion auf Vercel privat: Sie hat keine URL, nur der Zeitplan ruft sie
 * auf, am Proxy vorbei. Er braucht deshalb weder eine Ausnahme im Proxy noch ein eigenes Geheimnis.
 */
export const POST = handleSchedule(touchDatabase);
