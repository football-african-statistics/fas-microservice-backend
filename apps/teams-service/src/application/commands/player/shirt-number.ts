import { ConflictException } from '@nestjs/common';
import { Not, Repository } from 'typeorm';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';

/** Nombre del índice único parcial (team_id, shirt_number) definido en PlayerOrmEntity. */
export const SHIRT_NUMBER_INDEX = 'UQ_player_team_shirt_number';

/**
 * Devuelve el jugador del equipo que ya usa ese dorsal (excluyendo `excludeId`),
 * o null si está libre. Sin equipo o sin dorsal no hay restricción.
 */
export async function findShirtNumberHolder(
  repo: Repository<PlayerOrmEntity>,
  teamId: string | null | undefined,
  shirtNumber: number | null | undefined,
  excludeId?: string,
): Promise<PlayerOrmEntity | null> {
  if (!teamId || shirtNumber === null || shirtNumber === undefined) return null;
  return repo.findOne({
    where: { teamId, shirtNumber, ...(excludeId ? { id: Not(excludeId) } : {}) },
  });
}

function conflict(shirtNumber: number, holder?: PlayerOrmEntity | null): ConflictException {
  const who = holder ? ` (${holder.firstName} ${holder.lastName})` : '';
  return new ConflictException(
    `El dorsal ${shirtNumber} ya está asignado a otro jugador del equipo${who}.`,
  );
}

/** Lanza Conflict si el dorsal ya está ocupado en el equipo. */
export async function assertShirtNumberAvailable(
  repo: Repository<PlayerOrmEntity>,
  teamId: string | null | undefined,
  shirtNumber: number | null | undefined,
  excludeId?: string,
): Promise<void> {
  const holder = await findShirtNumberHolder(repo, teamId, shirtNumber, excludeId);
  if (holder) throw conflict(shirtNumber as number, holder);
}

/**
 * Traduce la violación del índice único (carrera entre dos escrituras que
 * pasaron la validación a la vez) a un Conflict legible.
 */
export function rethrowShirtNumberViolation(err: unknown, shirtNumber?: number | null): never {
  const e = err as { code?: string; constraint?: string; driverError?: { constraint?: string } };
  const constraint = e?.constraint ?? e?.driverError?.constraint;
  if (e?.code === '23505' && constraint === SHIRT_NUMBER_INDEX) {
    throw conflict(shirtNumber ?? 0);
  }
  throw err;
}

/**
 * Libera el dorsal en el equipo quitándoselo a cualquier otro jugador que lo
 * tenga. Se usa solo cuando la fuente es autoritativa (planilla de equipo OCR).
 * Devuelve cuántos jugadores perdieron el dorsal.
 */
export async function releaseShirtNumber(
  repo: Repository<PlayerOrmEntity>,
  teamId: string,
  shirtNumber: number,
  exceptPlayerId?: string,
): Promise<number> {
  const res = await repo.update(
    {
      teamId,
      shirtNumber,
      ...(exceptPlayerId ? { id: Not(exceptPlayerId) } : {}),
    },
    { shirtNumber: null as unknown as number },
  );
  return res.affected ?? 0;
}
