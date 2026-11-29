import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { cliente } from '../../../models/cliente';
import { AuthService } from '../../../services/auth.service';
import { ClienteService } from '../../../services/cliente.service';
import { CpfService } from '../../../services/cpf.service';

interface ViaCepResponse {
  erro?: boolean;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
}

@Component({
  selector: 'app-clientes',
  imports: [CommonModule, FormsModule],
  templateUrl: './clientes.component.html',
  styleUrl: './clientes.component.scss'
})
export class ClientesComponent {
  clientes: cliente[] = [];
  paginaAtual = 1;
  MaxPag = 6;

  clienteService = inject(ClienteService);
  authService = inject(AuthService);
  private readonly cpfService = inject(CpfService);
  private readonly http = inject(HttpClient);

  clienteEmCadastro = new cliente();
  modalAberto = false;
  modoEdicao = false;
  private consultaCepAtual = 0;

  constructor() {
    this.carregarClientes();
  }

  carregarClientes(): void {
    this.clienteService.listAll().subscribe({
      next: clientes => {
        this.clientes = clientes;
        if (this.paginaAtual > this.totalPaginas) {
          this.paginaAtual = this.totalPaginas;
        }
      },
      error: erro => {
        console.error(erro.status, erro);
        Swal.fire({
          icon: 'error',
          title: 'Erro!',
          text: this.mensagemDeErro(erro, 'Não foi possível carregar os clientes.')
        });
      }
    });
  }

  get clientesPaginados(): cliente[] {
    const inicio = (this.paginaAtual - 1) * this.MaxPag;
    return this.clientes.slice(inicio, inicio + this.MaxPag);
  }

  get totalPaginas(): number {
    return Math.ceil(this.clientes.length / this.MaxPag) || 1;
  }

  get paginas(): number[] {
    return Array.from({ length: this.totalPaginas }, (_, indice) => indice + 1);
  }

  irParaPagina(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas) {
      this.paginaAtual = pagina;
    }
  }

  paginaAnterior(): void {
    this.irParaPagina(this.paginaAtual - 1);
  }

  paginaProxima(): void {
    this.irParaPagina(this.paginaAtual + 1);
  }

  abrirModal(): void {
    if (!this.authService.ehAdmin) return;
    this.modoEdicao = false;
    this.clienteEmCadastro = new cliente();
    this.modalAberto = true;
  }

  abrirModalEdicao(clienteParaEditar: cliente): void {
    if (!this.authService.ehAdmin) return;
    this.modoEdicao = true;
    this.clienteEmCadastro = new cliente(
      clienteParaEditar.id,
      clienteParaEditar.nome,
      clienteParaEditar.cpf,
      clienteParaEditar.telefone,
      clienteParaEditar.cep,
      clienteParaEditar.logradouro,
      clienteParaEditar.bairro,
      clienteParaEditar.cidade
    );
    this.modalAberto = true;
  }

  fecharModal(): void {
    this.modalAberto = false;
  }

  formatarCpf(valor: string): string {
    return this.clienteService.formatarCpf(valor);
  }

  atualizarCep(valor: string): void {
    const cep = (valor || '').replace(/\D/g, '').slice(0, 8);
    this.clienteEmCadastro.cep = cep;
    const consultaId = ++this.consultaCepAtual;

    if (cep.length !== 8) {
      this.limparEndereco();
      return;
    }

    this.http.get<ViaCepResponse>(`https://viacep.com.br/ws/${cep}/json/`).subscribe({
      next: dados => {
        if (consultaId !== this.consultaCepAtual || this.clienteEmCadastro.cep !== cep) {
          return;
        }
        if (dados.erro) {
          this.limparEndereco();
          Swal.fire({
            title: 'CEP não encontrado',
            text: 'O CEP informado não existe na base do ViaCEP.',
            icon: 'warning',
            confirmButtonText: 'Ok'
          });
          return;
        }
        this.clienteEmCadastro.logradouro = dados.logradouro ?? '';
        this.clienteEmCadastro.bairro = dados.bairro ?? '';
        this.clienteEmCadastro.cidade = dados.localidade ?? '';
      },
      error: (erro: HttpErrorResponse) => {
        if (consultaId !== this.consultaCepAtual) return;
        console.error(erro.status, erro);
        Swal.fire({
          icon: 'error',
          title: 'Erro ao consultar CEP',
          text: this.mensagemDeErro(erro, 'Não foi possível consultar o CEP.')
        });
      }
    });
  }

  salvar(): void {
    if (!this.authService.ehAdmin) return;

    const cpf = this.clienteEmCadastro.cpf.trim();
    const cep = this.clienteEmCadastro.cep.replace(/\D/g, '');
    if (
      !this.clienteEmCadastro.nome.trim() ||
      !this.clienteEmCadastro.telefone.trim() ||
      !cpf ||
      !cep
    ) {
      Swal.fire({
        icon: 'warning',
        title: 'Campos obrigatórios',
        text: 'Preencha nome, telefone, CPF e CEP!'
      });
      return;
    }

    if (!this.cpfService.validarCPF(cpf.replace(/\D/g, ''))) {
      Swal.fire({
        icon: 'warning',
        title: 'CPF inválido',
        text: 'Informe um CPF válido.'
      });
      return;
    }

    if (cep.length !== 8) {
      Swal.fire({
        icon: 'warning',
        title: 'CEP inválido',
        text: 'O CEP deve conter 8 dígitos numéricos.'
      });
      return;
    }

    const clienteParaSalvar = new cliente(
      this.clienteEmCadastro.id,
      this.clienteEmCadastro.nome.trim(),
      this.clienteService.formatarCpf(cpf),
      this.clienteEmCadastro.telefone.trim(),
      cep,
      this.clienteEmCadastro.logradouro,
      this.clienteEmCadastro.bairro,
      this.clienteEmCadastro.cidade
    );
    const requisicao = this.modoEdicao
      ? this.clienteService.update(clienteParaSalvar.id, clienteParaSalvar)
      : this.clienteService.create(clienteParaSalvar);

    requisicao.subscribe({
      next: () => {
        this.modalAberto = false;
        this.carregarClientes();
        Swal.fire({
          icon: 'success',
          title: 'Sucesso!',
          text: this.modoEdicao ? 'Cliente atualizado com sucesso.' : 'Cliente cadastrado com sucesso.',
          timer: 2000,
          showConfirmButton: false
        });
      },
      error: (erro: HttpErrorResponse) => {
        console.error(erro.status, erro);
        Swal.fire({
          icon: 'error',
          title: 'Erro',
          text: this.mensagemDeErro(erro, this.modoEdicao
            ? 'Não foi possível atualizar o cliente.'
            : 'Não foi possível cadastrar o cliente.')
        });
      }
    });
  }

  excluir(id: number): void {
    if (!this.authService.ehAdmin) return;

    Swal.fire({
      title: 'Tem certeza?',
      text: 'Essa ação removerá o cliente permanentemente do banco de dados!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Sim, excluir!',
      cancelButtonText: 'Cancelar'
    }).then(result => {
      if (!result.isConfirmed) return;

      this.clienteService.delete(id).subscribe({
        next: () => {
          this.carregarClientes();
          Swal.fire({
            icon: 'success',
            title: 'Excluído!',
            text: 'Cliente removido com sucesso.',
            timer: 2000,
            showConfirmButton: false
          });
        },
        error: (erro: HttpErrorResponse) => {
          console.error(erro.status, erro);
          const padrao = erro.status === 502 || erro.status === 409
            ? 'Não foi possível excluir. O cliente pode estar vinculado a um romaneio.'
            : 'Não foi possível excluir o cliente.';
          Swal.fire({
            icon: 'error',
            title: 'Erro!',
            text: erro.status === 502 || erro.status === 409
              ? padrao
              : this.mensagemDeErro(erro, padrao)
          });
        }
      });
    });
  }

  formatarCep(valor: string): string {
    return this.clienteService.formatarCep(valor);
  }

  formatarTelefone(valor: string): string {
    return this.clienteService.formatarTelefone(valor);
  }

  endereco(clienteAtual: cliente): string {
    return [clienteAtual.logradouro, clienteAtual.bairro, clienteAtual.cidade]
      .map(parte => parte?.trim())
      .filter(Boolean)
      .join(', ');
  }

  private limparEndereco(): void {
    this.clienteEmCadastro.logradouro = '';
    this.clienteEmCadastro.bairro = '';
    this.clienteEmCadastro.cidade = '';
  }

  private mensagemDeErro(erro: HttpErrorResponse, padrao: string): string {
    if (erro.status === 0) return 'Não foi possível conectar ao servidor.';
    if (erro.status === 401) return 'Sessão expirada. Faça login novamente.';
    if (erro.status === 403) return 'Você não tem permissão para esta ação.';
    if (erro.status === 404) return 'Cliente não encontrado.';
    if (typeof erro.error === 'string' && erro.error.trim()) return erro.error;
    if (erro.status === 400) return 'Dados inválidos. Verifique CPF, telefone e CEP.';
    if (erro.status === 502) return 'Erro no servidor ao processar o cliente. Tente novamente.';
    return padrao;
  }
}
