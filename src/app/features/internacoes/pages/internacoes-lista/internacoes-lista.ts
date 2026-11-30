import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { PageResponse } from '../../../../shared/interfaces/page-response';
import { ConveniosService } from '../../../convenios/services/convenios-service';
import { InternacoesPageRequest } from '../../interfaces/internacoes-page-request';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideBedSingle,
  LucideBellRing,
  LucideCalendarPlus,
  LucideClipboardList,
  LucideFunnelX,
  LucideSearchX,
  LucideTriangleAlert,
} from '@lucide/angular';
import { ButtonModule } from 'primeng/button';
import { DataViewModule, DataViewPageEvent } from 'primeng/dataview';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  EMPTY,
  finalize,
  forkJoin,
  map,
  merge,
  of,
  startWith,
  Subject,
  switchMap,
  tap,
} from 'rxjs';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { EmptyList } from '../../../../shared/components/empty-list/empty-list';
import { InfoCard } from '../../../../shared/components/info-card/info-card';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { InfoCardContent } from '../../../../shared/interfaces/info-card-content';
import { dateToLocalDate } from '../../../../shared/utils/local-date';
import { FilterInternacoesCard } from '../../components/filter-internacoes-card/filter-internacoes-card';
import { DialogRegistrarAltaInternacao } from '../../components/dialog-registrar-alta-internacao/dialog-registrar-alta-internacao';
import { InternacaoCard } from '../../components/internacao-card/internacao-card';
import { EtapaTratamento } from '../../enums/etapa-tratamento';
import { ETAPA_TRATAMENTO_CONFIG } from '../../interfaces/etapa-tratamento-config';
import { InternacaoCardContent } from '../../interfaces/internacao-card-content';
import { Internacao } from '../../interfaces/internacao';
import { InternacoesService } from '../../services/internacoes-service';
import { AuthService } from '../../../../core/services/auth-service';

@Component({
  selector: 'app-internacoes-lista',
  host: {
    class: 'flex min-w-0 flex-col gap-8',
  },
  imports: [
    ButtonModule,
    ConfirmDialog,
    DataViewModule,
    RouterLink,
    SkeletonModule,
    EmptyList,
    DialogRegistrarAltaInternacao,
    FilterInternacoesCard,
    InfoCard,
    PageHeader,
    InternacaoCard,
    LucideCalendarPlus,
    LucideFunnelX,
  ],
  templateUrl: './internacoes-lista.html',
  styleUrl: './internacoes-lista.css',
})
export class InternacoesLista implements OnInit {
  private readonly internacoesService = inject(InternacoesService);
  private readonly messageService = inject(MessageService);
  private readonly authService = inject(AuthService);
  protected readonly isAdmin = this.authService.hasRole('ADMIN');
  private readonly conveniosService = inject(ConveniosService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly pagina = signal<PageResponse<Internacao> | null>(null);
  protected readonly loading = signal(true);
  protected readonly falhaCarregamento = signal(false);
  protected readonly tamanhoPagina = signal(10);
  private readonly indicePagina = signal(0);
  private readonly mudancaPagina = new Subject<{ page: number; size: number }>();
  private readonly atualizacaoPagina = new Subject<void>();
  protected readonly totalRegistros = computed(() => this.pagina()?.totalElements ?? 0);
  protected readonly mutationLoading = computed(() => this.internacoesService.loading().mutation);
  protected readonly skeletonCards = computed(() => Array.from({ length: this.tamanhoPagina() }));
  protected readonly emptySearchIcon = LucideSearchX;
  protected readonly emptyInternacoesIcon = LucideBedSingle;

  protected readonly dataviewPt = {
    root: {
      class: 'flex! min-w-0 flex-col gap-2',
    },
    content: {
      class: 'min-w-0 overflow-hidden bg-transparent!',
    },
    pcPaginator: {
      root: {
        class: 'border! border-border-default',
      },
    },
  };

  protected readonly infoInternacoes = computed<InfoCardContent[]>(() => {
    const contagemPorEtapa = this.internacoesService.reportCountByEtapa();

    return [
      {
        value: this.internacoesService.reportCountTotal(),
        label: 'Internações totais',
        icon: LucideClipboardList,
        color: '#155dfc',
      },
      {
        value: this.internacoesService.reportCountAtivos(),
        label: 'Internações ativas',
        icon: LucideBedSingle,
        color: '#00a63e',
      },
      {
        value: contagemPorEtapa[EtapaTratamento.PROXIMO_ALTA] ?? 0,
        label: 'Próximas da alta',
        icon: LucideBellRing,
        color: '#e17100',
      },
      {
        value: contagemPorEtapa[EtapaTratamento.ALTA_VENCIDA] ?? 0,
        label: 'Altas vencidas',
        icon: LucideTriangleAlert,
        color: '#e7000b',
      },
    ];
  });

  protected readonly busca = signal('');
  private readonly termoBusca = toSignal(
    toObservable(this.busca).pipe(debounceTime(800), distinctUntilChanged()),
    { initialValue: '' },
  );
  protected readonly convenioSelecionado = signal('todos');
  protected readonly etapaTratamentoSelecionada = signal('todos');
  protected readonly periodoEntradaSelecionado = signal<Date[] | null>(null);
  protected readonly first = computed(() => this.indicePagina() * this.tamanhoPagina());
  protected readonly internacaoSelecionada = signal<Internacao | null>(null);
  protected readonly internacaoParaExclusao = signal<{ id: number; nome: string } | null>(null);
  protected readonly registrarAltaVisible = signal(false);
  protected readonly excluirInternacaoVisible = signal(false);

  protected readonly convenios = computed(() => [
    { name: 'Todos os convênios', code: 'todos' },
    ...this.conveniosService
      .convenios()
      .map((convenio) => ({ name: convenio.descricao, code: String(convenio.id) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
  ]);

  private readonly filtros = computed<Omit<InternacoesPageRequest, 'page' | 'size'>>(() => {
    const busca = this.termoBusca().trim();
    const [inicio, fim] = this.periodoEntradaSelecionado() ?? [];

    return {
      termo: busca || undefined,
      convenioId:
        this.convenioSelecionado() === 'todos' ? undefined : Number(this.convenioSelecionado()),
      stage:
        this.etapaTratamentoSelecionada() === 'todos'
          ? undefined
          : (this.etapaTratamentoSelecionada() as EtapaTratamento),
      dataInicio: inicio && fim ? dateToLocalDate(inicio) : undefined,
      dataFim: inicio && fim ? dateToLocalDate(fim) : undefined,
    };
  });
  protected readonly temFiltros = computed(() =>
    Object.values(this.filtros()).some((valor) => valor !== undefined),
  );

  protected readonly etapasTratamento = [
    { name: 'Todas etapas', code: 'todos' },
    ...Object.values(EtapaTratamento).map((etapa) => ({
      name: ETAPA_TRATAMENTO_CONFIG[etapa].label,
      code: etapa,
    })),
  ];

  constructor() {
    toObservable(this.filtros)
      .pipe(
        distinctUntilChanged(
          (anterior, atual) => JSON.stringify(anterior) === JSON.stringify(atual),
        ),
        switchMap((filtros) =>
          merge(
            this.mudancaPagina,
            this.atualizacaoPagina.pipe(
              map(() => ({ page: this.indicePagina(), size: this.tamanhoPagina() })),
            ),
          ).pipe(
            startWith({ page: 0, size: this.tamanhoPagina() }),
            switchMap((paginacao) => this.carregarPagina({ ...filtros, ...paginacao })),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  protected readonly internacoesCards = computed<InternacaoCardContent[]>(() =>
    (this.pagina()?.content ?? []).map((internacao) => ({
      ...internacao,
      tempoInternado: this.internacoesService.calcularTempoInternado(
        internacao.dataEntrada,
        internacao.dataSaida,
      ),
    })),
  );

  protected onPage(event: DataViewPageEvent): void {
    this.mudancaPagina.next({ page: Math.floor(event.first / event.rows), size: event.rows });
  }

  protected tentarNovamente(): void {
    this.atualizacaoPagina.next();
  }

  private carregarPagina(consulta: InternacoesPageRequest) {
    this.indicePagina.set(consulta.page);
    this.tamanhoPagina.set(consulta.size);
    this.loading.set(true);
    this.falhaCarregamento.set(false);

    return this.internacoesService.getInternacoesPaginadas(consulta).pipe(
      switchMap((pagina) => {
        const ultimaPagina = Math.max(0, pagina.totalPages - 1);
        return pagina.page > ultimaPagina
          ? this.internacoesService.getInternacoesPaginadas({ ...consulta, page: ultimaPagina })
          : of(pagina);
      }),
      tap((pagina) => {
        this.pagina.set(pagina);
        this.indicePagina.set(pagina.page);
        this.tamanhoPagina.set(pagina.size);
      }),
      catchError(() => {
        this.pagina.set(null);
        this.falhaCarregamento.set(true);
        return EMPTY;
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  protected clearFilters(): void {
    this.busca.set('');
    this.convenioSelecionado.set('todos');
    this.etapaTratamentoSelecionada.set('todos');
    this.periodoEntradaSelecionado.set(null);
  }

  protected abrirRegistrarAlta(internacao: Internacao): void {
    if (!this.isAdmin) return;

    this.internacaoSelecionada.set(internacao);
    this.registrarAltaVisible.set(true);
  }

  protected solicitarExclusao(internacao: { id: number; nome: string }): void {
    if (!this.isAdmin) return;

    this.internacaoParaExclusao.set(internacao);
    this.excluirInternacaoVisible.set(true);
  }

  protected excluirInternacao(): void {
    const internacao = this.internacaoParaExclusao();
    if (!internacao || !this.isAdmin) return;

    this.internacoesService.deleteInternacao(internacao.id).subscribe({
      next: () => {
        this.recarregarRelatorios();
        this.excluirInternacaoVisible.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Internação excluída!',
          detail: 'A internação foi excluída com sucesso.',
          life: 3000,
        });
      },
    });
  }

  protected recarregarRelatorios(): void {
    this.atualizacaoPagina.next();
    this.carregarIndicadores().subscribe({ error: () => {} });
  }

  ngOnInit(): void {
    forkJoin({
      convenios: this.conveniosService.getAllConvenios(),
      indicadores: this.carregarIndicadores(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => {} });
  }

  private carregarIndicadores() {
    return forkJoin({
      total: this.internacoesService.getReportCountTotal(),
      ativas: this.internacoesService.getReportCountAtivos(),
      proximasDaAlta: this.internacoesService.getReportCountByEtapa(EtapaTratamento.PROXIMO_ALTA),
      altasVencidas: this.internacoesService.getReportCountByEtapa(EtapaTratamento.ALTA_VENCIDA),
    });
  }
}
