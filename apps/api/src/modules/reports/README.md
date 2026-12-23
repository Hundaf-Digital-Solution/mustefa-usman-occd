# Reports & Analytics Module Boundary

## Ownership

Aggregated analytics, branch sales performance, driver performance, stock turnover, credit aging reports, consolidated Super Admin summaries.

## Hexagonal Architecture Layers

- `domain/`: ReportAggregate entity, MetricCalculators, DateRangeFilter.
- `application/`: GetSuperAdminDashboardUseCase, GetBranchSummaryUseCase, ExportReportUseCase, ReportReadPort.
- `infrastructure/`: DrizzleReportingQueryService (optimized read-only aggregation queries).
- `presentation/`: ReportsController, ReportsRoutes, ReportsSchemas.

## Architectural Boundaries & Invariants

Read-only analytics module. Computes reports using dedicated read projections. Never mutates transactional business state.
