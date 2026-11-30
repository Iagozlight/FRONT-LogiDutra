import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { Romaneio, ProdutoRomaneio } from '../../../models/romaneio';
import { cliente } from '../../../models/cliente';
import { Veiculo } from '../../../models/veiculos';
import { usuario } from '../../../models/usuarios';
import { AuthService } from '../../../services/auth.service';
import { ClienteService } from '../../../services/cliente.service';
import { RomaneioService, RomaneiosRequestDTO } from '../../../services/romaneio.service';
import { UsuarioService } from '../../../services/usuario-service.service';
import { VeiculoHttpService } from '../../../services/veiculo-http.service';
import { Entregas } from '../../../models/entregas';

interface ClienteRomaneio {
  dados: cliente;
  produtos: ProdutoRomaneio[];
  status?: string;
}

interface DetalhesExtras {
  motoristaId: number | null;
  veiculoId: number | null;
  motoristaNome?: string;
  veiculoPlaca?: string;
  horario: string;
  clientes: ClienteRomaneio[];
}

interface ProdutoForm {
  nome: string;
  quantidade: number;
}

@Component({
  selector: 'app-romaneios-details',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './romaneios-details.component.html',
  styleUrl: './romaneios-details.component.scss'
})
export class RomaneiosDetailsComponent {
  titulo = 'Cadastrar romaneio';
  romaneio = new Romaneio(0, new Date(), [], new Veiculo(0, '', '', '', false), new usuario(0, ''), []);
  dataFormulario = this.formatarDataInput(this.romaneio.data);
  horarioRomaneio = '';
  carregando = false;
  salvando = false;
  erro = '';
  motoristas: usuario[] = [];
  veiculos: Veiculo[] = [];
  veiculo: Veiculo = new Veiculo(0, '', '', '', false);
  motoristaId: number | null = null;
  veiculoId: number | null = null;
  clientesPendentes: ClienteRomaneio[] = [];
  clientesDisponiveis: cliente[] = [];
  clienteSelecionadoId: number | null = null;
  produtoFormularios: Record<number, ProdutoForm> = {};

  get clientesParaAdicionar(): cliente[] {
    const idsPendentes = new Set(this.clientesPendentes.map(clienteAtual => Number(clienteAtual.dados.id)));
    return this.clientesDisponiveis.filter(clienteAtual => !idsPendentes.has(Number(clienteAtual.id)));
  }

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly clienteService = inject(ClienteService);
  private readonly romaneioService = inject(RomaneioService);
  private readonly usuarioService = inject(UsuarioService);
  private readonly veiculoHttpService = inject(VeiculoHttpService);

  constructor() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    const romaneioRecebido = history.state.romaneio as Romaneio | undefined;
    this.carregarOpcoes();

    if (id > 0) {
      this.titulo = 'Editar romaneio';
      if (romaneioRecebido) {
        this.definirRomaneio(romaneioRecebido);
        this.carregarDetalhesExtras(id);
      } else {
        this.carregando = true;
        this.romaneioService.findById(id).subscribe({
          next: romaneioEncontrado => {
            this.definirRomaneio(romaneioEncontrado);
            this.carregarDetalhesExtras(id);
            this.carregando = false;
          },
          error: erro => {
            console.error('Erro ao buscar romaneio:', erro);
            this.carregando = false;
            this.erro = 'Não foi possível carregar o romaneio.';
          }
        });
      }
    }
  }

  adicionarClienteSelecionado(id: number | null): void {
    if (!id) {
      this.clienteSelecionadoId = null;
      return;
    }

    const clienteSelecionado = this.clientesDisponiveis.find(clienteAtual => Number(clienteAtual.id) === Number(id));
    if (
      clienteSelecionado &&
      !this.clientesPendentes.some(clienteAtual => Number(clienteAtual.dados.id) === Number(id))
    ) {
      this.clientesPendentes.push({
        dados: { ...clienteSelecionado },
        produtos: []
      });
      this.inicializarFormularioProduto(Number(clienteSelecionado.id));
    }
    this.clienteSelecionadoId = null;
  }

  adicionarProdutoCliente(clienteAtual: ClienteRomaneio): void {
    console.log("Estive aqui");
    const formulario = this.formularioProduto(clienteAtual.dados.id);
    const nome = formulario.nome.trim();
    const quantidade = Math.floor(Number(formulario.quantidade));
    if (!nome || quantidade < 1) {
      return;
    }

    clienteAtual.produtos.push({ nome, quantidade });
    formulario.nome = '';
    formulario.quantidade = 1;
  }

  removerProdutoCliente(clienteAtual: ClienteRomaneio, indice: number): void {
    clienteAtual.produtos.splice(indice, 1);
  }

  removerCliente(indice: number): void {
    const clienteRemovido = this.clientesPendentes[indice];
    this.clientesPendentes.splice(indice, 1);
    if (clienteRemovido) {
      delete this.produtoFormularios[clienteRemovido.dados.id];
    }
  }

  salvar(): void {
    if (this.salvando || this.carregando) {
      return;
    }

    const usuarioLogado = this.authService.usuarioAtual;
    if (!usuarioLogado || !usuarioLogado.id) {
      Swal.fire({
        icon: 'warning',
        title: 'Sessão inválida',
        text: 'Usuário logado não identificado. Faça login novamente.'
      });
      return;
    }

    if (!this.dataFormulario) {
      Swal.fire({ title: 'Atenção', text: 'Informe a data do romaneio.', icon: 'warning' });
      return;
    }

    if (!this.veiculo || !this.veiculo.id) {
      Swal.fire({ title: 'Atenção', text: 'Selecione um veículo para o romaneio.', icon: 'warning' });
      return;
    }

    if (!this.motoristaId) {
      Swal.fire({ title: 'Atenção', text: 'Selecione um motorista para o romaneio.', icon: 'warning' });
      return;
    }

    if (!this.clientesPendentes.length) {
      Swal.fire({
        title: 'Atenção',
        text: 'Informe pelo menos um cliente completo na lista.',
        icon: 'warning'
      });
      return;
    }

    if (this.clientesPendentes.some(clienteAtual => !clienteAtual.produtos.length)) {
      Swal.fire({
        title: 'Sem produtos',
        text: 'Adicione pelo menos um produto para cada cliente.',
        icon: 'warning'
      });
      return;
    }

    if (this.clientesPendentes.some(clienteAtual => Number(clienteAtual.dados.id) <= 0)) {
      Swal.fire({
        title: 'Cliente inválido',
        text: 'Selecione clientes já cadastrados para o romaneio.',
        icon: 'warning'
      });
      return;
    }

    const clienteIds = this.clientesPendentes.map(clienteAtual => Number(clienteAtual.dados.id));
    const payload: RomaneiosRequestDTO = {
      data: this.formatarDataParaBackend(this.dataFormulario),
      veiculoId: Number(this.veiculo.id),
      usuarioId: Number(this.motoristaId),
      entregas: this.clientesPendentes.map(clienteAtual => ({
        cliente: { id: Number(clienteAtual.dados.id) },
        produtos: clienteAtual.produtos
      }))
    };

    this.salvando = true;
    this.erro = '';
    const requisicao = this.romaneio.id > 0
      ? this.romaneioService.update(this.romaneio.id, payload)
      : this.romaneioService.create(payload);

    requisicao.subscribe({
      next: romaneioSalvo => {
        this.romaneio = romaneioSalvo;
        this.salvarDetalhesExtras(romaneioSalvo.id);
        this.salvando = false;
        Swal.fire({ title: 'Romaneio finalizado!', icon: 'success', confirmButtonText: 'Ok' })
          .then(() => this.voltar());
      },
      error: erro => {
        console.error('Erro ao finalizar romaneio:', erro);
        this.salvando = false;

        let mensagemDetalhada = 'Verifique as informações e tente novamente.';
        if (typeof erro?.error === 'string') {
          mensagemDetalhada = erro.error;
        } else if (erro?.error?.message) {
          mensagemDetalhada = erro.error.message;
        }

        this.erro = mensagemDetalhada;
        Swal.fire({
          title: 'Não foi possível finalizar',
          text: mensagemDetalhada,
          icon: 'error',
          confirmButtonText: 'Ok'
        });
      }
    });
  }

  voltar(): void {
    this.router.navigate([this.authService.ehAdmin ? '/admin/romaneios' : '/usuario/romaneios']);
  }

  private carregarOpcoes(): void {
    this.usuarioService.listAll().subscribe({
      next: usuarios => {
        this.motoristas = (Array.isArray(usuarios) ? usuarios : [])
          .filter(usuarioAtual => usuarioAtual.role === 'USER')
          .map(usuarioAtual => ({ ...usuarioAtual, id: Number(usuarioAtual.id) }));
      },
      error: erro => {
        console.error('Erro ao carregar motoristas:', erro);
        this.erro = 'Não foi possível carregar os motoristas.';
      }
    });

    this.veiculoHttpService.listAll().subscribe({
      next: veiculos => {
        this.veiculos = (Array.isArray(veiculos) ? veiculos : [])
          .map(veiculoAtual => ({ ...veiculoAtual, id: Number(veiculoAtual.id) }));
      },
      error: erro => {
        console.error('Erro ao carregar veículos:', erro);
        this.erro = 'Não foi possível carregar os veículos.';
      }
    });

    this.clienteService.listAll().subscribe({
      next: clientes => {
        this.clientesDisponiveis = Array.isArray(clientes) ? clientes : [];
        this.sincronizarDadosClientes();
      },
      error: erro => {
        console.error('Erro ao carregar clientes:', erro);
        this.erro = 'Não foi possível carregar os clientes.';
      }
    });
  }

  private carregarDetalhesExtras(id: number): void {
    const salvo = localStorage.getItem(`romaneio-detalhes:${id}`);
    if (!salvo) {
      return;
    }

    try {
      const detalhes = JSON.parse(salvo) as DetalhesExtras;
      this.motoristaId = detalhes.motoristaId ?? null;
      this.veiculoId = detalhes.veiculoId ?? null;
      this.horarioRomaneio = detalhes.horario || '';
      this.clientesPendentes = Array.isArray(detalhes.clientes)
        ? detalhes.clientes.map(clienteAtual => this.normalizarClienteRomaneio(clienteAtual))
        : [];
      this.clientesPendentes.forEach(clienteAtual => this.inicializarFormularioProduto(clienteAtual.dados.id));
      this.sincronizarDadosClientes();
    } catch {
      this.motoristaId = null;
      this.veiculoId = null;
      this.horarioRomaneio = '';
      this.clientesPendentes = [];
    }
  }

  private salvarDetalhesExtras(id: number): void {
    const detalhes: DetalhesExtras = {
      motoristaId: this.motoristaId,
      veiculoId: this.veiculoId,
      motoristaNome: this.motoristas.find(m => m.id === this.motoristaId)?.nome,
      veiculoPlaca: this.veiculos.find(v => v.id === this.veiculoId)?.placa,
      horario: this.horarioRomaneio,
      clientes: this.clientesPendentes
    };
    localStorage.setItem(`romaneio-detalhes:${id}`, JSON.stringify(detalhes));
  }

  private normalizarClienteRomaneio(clienteAtual: ClienteRomaneio | cliente): ClienteRomaneio {
    if ('dados' in clienteAtual) {
      return {
        dados: clienteAtual.dados,
        produtos: Array.isArray(clienteAtual.produtos) ? clienteAtual.produtos : [],
        status: clienteAtual.status
      };
    }
    return { dados: clienteAtual, produtos: [] };
  }

  private sincronizarDadosClientes(): void {
    const clientesPorId = new Map(
      this.clientesDisponiveis.map(clienteAtual => [Number(clienteAtual.id), clienteAtual])
    );
    this.clientesPendentes = this.clientesPendentes.map(clienteAtual => {
      const clienteAtualizado = clientesPorId.get(Number(clienteAtual.dados.id));
      return clienteAtualizado
        ? { ...clienteAtual, dados: { ...clienteAtualizado } }
        : clienteAtual;
    });
  }

  private inicializarFormularioProduto(clienteId: number): void {
    if (!this.produtoFormularios[clienteId]) {
      this.produtoFormularios[clienteId] = { nome: '', quantidade: 1 };
    }
  }

  private formularioProduto(clienteId: number): ProdutoForm {
    this.inicializarFormularioProduto(clienteId);
    return this.produtoFormularios[clienteId];
  }

  enderecoResumido(clienteAtual: cliente): string {
    return [clienteAtual.logradouro, clienteAtual.bairro, clienteAtual.cidade]
      .map(parte => parte?.trim())
      .filter(Boolean)
      .join(', ');
  }

  private definirRomaneio(romaneio: Romaneio): void {
    this.romaneio = new Romaneio(romaneio.id, romaneio.data, romaneio.produtoList || [], this.veiculo, romaneio.motorista, romaneio.clientes || []);
    this.dataFormulario = this.formatarDataInput(this.romaneio.data);
  }

  private formatarDataInput(data: Date): string {
    const d = new Date(data);
    const ano = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }

  private formatarDataParaBackend(dataStr: string): string {
    if (!dataStr) return '';
    const partes = dataStr.split('-');
    if (partes.length === 3) {
      const [ano, mes, dia] = partes;
      return `${dia}/${mes}/${ano}`;
    }
    return dataStr;
  }
}
