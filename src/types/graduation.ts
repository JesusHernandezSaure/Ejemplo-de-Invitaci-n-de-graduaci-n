import type { Timestamp } from 'firebase/firestore';

export type RelationshipType =
  | 'Familiar'
  | 'Amistad'
  | 'Docente'
  | 'Invitado Especial';

export type GuestStatus = 'confirmed' | 'checked_in' | 'cancelled';

export interface GuestRecord {
  ticketId: string;
  ticketCode: string;
  fullName: string;
  email: string;
  phone: string;
  guestsCount: number;
  relationship: RelationshipType;
  notes: string;
  status: GuestStatus;
  checkedInAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface GuestPassRecord {
  ticketId: string;
  ticketCode: string;
  displayName: string;
  guestsCount: number;
  relationship: RelationshipType;
  status: GuestStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const EVENT_CONFIG = {
  institution: 'Facultad de Ciencias e Ingeniería',
  generation: 'Generación 2026',
  title: 'Ceremonia de Graduación',
  subtitle: 'Acto Académico y Gala de Honor',
  targetDateIso: '2026-12-29T19:00:00-06:00',
  displayDate: 'Martes 29 de Diciembre de 2026',
  displayTime: '19:00 hrs · Recepción desde las 18:15 hrs',
  venueName: 'Gran Salón Universitario & Auditorio Magno',
  venueAddress: 'Av. Universidad 3000, Pabellón Central',
  dressCode: 'Etiqueta Rigurosa · Gala Negro y Dorado',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Auditorio+Universitario',
  schedule: [
    {
      time: '18:15',
      title: 'Recepción y Acceso QR',
      detail: 'Validación rápida de pase digital en vestíbulo principal y fotografía de bienvenida.',
    },
    {
      time: '19:00',
      title: 'Acto Solemne de Graduación',
      detail: 'Desfile de togados, discurso de generación y entrega oficial de reconocimientos.',
    },
    {
      time: '20:45',
      title: 'Brindis de Honor',
      detail: 'Copa de bienvenida en la galería de mármol junto a familiares y claustro docente.',
    },
    {
      time: '21:30',
      title: 'Cena de Gala y Celebración',
      detail: 'Banquete de tres tiempos y música en vivo en el Gran Salón.',
    },
  ],
} as const;

export const RELATIONSHIP_OPTIONS: RelationshipType[] = [
  'Familiar',
  'Amistad',
  'Docente',
  'Invitado Especial',
];

export const FIELD_LIMITS = {
  ticketIdMin: 16,
  ticketIdMax: 64,
  fullNameMin: 2,
  fullNameMax: 100,
  emailMax: 150,
  phoneMax: 30,
  notesMax: 300,
  guestsCountMin: 1,
  guestsCountMax: 4,
} as const;
