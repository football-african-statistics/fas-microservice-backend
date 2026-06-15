/**
 * Domain Service base.
 * Usa esto cuando la lógica de negocio involucra múltiples entidades/aggregates.
 * Ejemplo: StandingsCalculator, TransferEligibilityChecker, MatchResultProcessor.
 *
 * Reglas:
 * - NO depende de infraestructura (no imports de TypeORM, Mongoose, etc.)
 * - Recibe datos a través de interfaces (puertos)
 * - Retorna resultados puros o emite eventos de dominio
 */
export abstract class DomainService {
  protected readonly serviceName: string;

  constructor(name: string) {
    this.serviceName = name;
  }
}
