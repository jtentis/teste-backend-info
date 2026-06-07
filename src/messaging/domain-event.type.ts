export type DomainEventAction = 'created' | 'updated' | 'deleted';

export type DomainEventResource = 'brand' | 'vehicle_model' | 'vehicle';

export interface DomainEvent<TPayload = Record<string, unknown>> {
  id: string;
  action: DomainEventAction;
  resource: DomainEventResource;
  occurred_at: string;
  payload: TPayload;
}
