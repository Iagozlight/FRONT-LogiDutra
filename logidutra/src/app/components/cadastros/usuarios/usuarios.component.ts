import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { usuario } from '../../../models/usuarios';
import { UsuarioService } from '../../../services/usuario-service.service';
import { AuthService } from '../../../services/auth.service';

import Swal from 'sweetalert2';

@Component({
  selector: 'app-usuarios',
  imports: [CommonModule, FormsModule],
  templateUrl: './usuarios.component.html',
  styleUrl: './usuarios.component.scss'
})
export class UsuariosComponent {

  usuarios: usuario[] = [];

  paginaAtual = 1;
  MaxPag = 6;

  usuarioService = inject(UsuarioService);
  authService = inject(AuthService);

  usuarioEmCadastro = new usuario();
  modalAberto = false;
  modoEdicao = false;
  loginEditadoManualmente = false;

  constructor() {
    this.carregarUsuarios();
  }

  traduzirStatus(status?: string): string {
    switch (status) {
      case 'DISPONIVEL': return 'Disponível';
      case 'EM_ROTA': return 'Em rota';
      default: return '-';
    }
  }

  carregarUsuarios(): void {
    this.usuarioService.listAll().subscribe({
      next: (usuarios) => {
        this.usuarios = usuarios;
        if (this.paginaAtual > this.totalPaginas) {
          this.paginaAtual = this.totalPaginas;
        }
      },
      error: (erro) => {
        console.error('Erro ao carregar usuários:', erro.status, erro);
        Swal.fire({
          icon: 'error',
          title: 'Erro!',
          text: this.mensagemDeErro(erro, 'Não foi possível carregar os usuários.')
        });
      }
    });
  }

  get usuariosPaginados(): usuario[] {
    const inicio = (this.paginaAtual - 1) * this.MaxPag;
    return this.usuarios.slice(inicio, inicio + this.MaxPag);
  }

  get totalPaginas(): number {
    return Math.ceil(this.usuarios.length / this.MaxPag) || 1;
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
    this.modoEdicao = false;
    this.loginEditadoManualmente = false;
    this.usuarioEmCadastro = new usuario();
    this.modalAberto = true;
  }

  abrirModalEdicao(usuarioParaEditar: usuario): void {
    this.modoEdicao = true;
    this.loginEditadoManualmente = true;
    // Cria uma cópia dos dados para não alterar a tabela antes de salvar
    this.usuarioEmCadastro = new usuario(
      usuarioParaEditar.id,
      usuarioParaEditar.nome,
      '', // Senha mantida vazia na edição
      usuarioParaEditar.idade,
      usuarioParaEditar.role,
      usuarioParaEditar.status
    );
    this.usuarioEmCadastro.login = usuarioParaEditar.login ?? '';
    this.modalAberto = true;
  }

  sugerirLogin(): void {
    if (this.modoEdicao || this.loginEditadoManualmente) {
      return;
    }

    this.usuarioEmCadastro.login = this.usuarioEmCadastro.nome
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .replace(/\s+/g, '.')
      .replace(/[^a-z0-9.]/g, '');
  }

  fecharModal(): void {
    this.modalAberto = false;
  }

  salvar(): void {
    if (!this.usuarioEmCadastro.nome.trim() || !this.usuarioEmCadastro.login.trim() || !this.usuarioEmCadastro.role) {
      Swal.fire({
        icon: 'warning',
        title: 'Campos obrigatórios',
        text: 'Preencha nome, login e role!'
      });
      return;
    }

    if (!this.modoEdicao && !this.usuarioEmCadastro.senha) {
      Swal.fire({
        icon: 'warning',
        title: 'Campos obrigatórios',
        text: 'Informe uma senha para o novo usuário!'
      });
      return;
    }

    const usuarioLogado = this.authService.usuarioAtual;

    if (!usuarioLogado || !usuarioLogado.id) {
      Swal.fire({
        icon: 'warning',
        title: 'Sessão inválida',
        text: 'Usuário logado não identificado.'
      });
      return;
    }

    if (this.modoEdicao) {
      const usuarioAtualizado: Partial<usuario> = {
        nome: this.usuarioEmCadastro.nome.trim(),
        login: this.usuarioEmCadastro.login.trim(),
        idade: this.usuarioEmCadastro.idade,
        role: this.usuarioEmCadastro.role
      };
      if (this.usuarioEmCadastro.senha) {
        usuarioAtualizado.senha = this.usuarioEmCadastro.senha;
      }

      this.usuarioService
        .updateParcial(this.usuarioEmCadastro.id, usuarioAtualizado, usuarioLogado.id)
        .subscribe({
          next: () => {
            this.modalAberto = false;
            this.carregarUsuarios();
            Swal.fire({
              icon: 'success',
              title: 'Sucesso!',
              text: 'Usuário atualizado com sucesso.',
              timer: 2000,
              showConfirmButton: false
            });
          },
          error: (erro) => {
            console.error('Erro ao atualizar usuário:', erro.status, erro);
            Swal.fire({
              icon: 'error',
              title: 'Erro',
              text: this.mensagemDeErro(erro, 'Não foi possível atualizar o usuário.')
            });
          }
        });
    } else {
      // Criação (POST)
      const novoUsuario = new usuario(
        0,
        this.usuarioEmCadastro.nome.trim(),
        this.usuarioEmCadastro.senha,
        this.usuarioEmCadastro.idade,
        this.usuarioEmCadastro.role
      );
      novoUsuario.login = this.usuarioEmCadastro.login.trim();

      this.usuarioService
        .create(novoUsuario, usuarioLogado.id)
        .subscribe({
          next: () => {
            this.modalAberto = false;
            this.carregarUsuarios();
            Swal.fire({
              icon: 'success',
              title: 'Sucesso!',
              text: 'Usuário cadastrado com sucesso.',
              timer: 2000,
              showConfirmButton: false
            });
          },
          error: (erro) => {
            console.error('Erro ao cadastrar usuário:', erro.status, erro);
            Swal.fire({
              icon: 'error',
              title: 'Erro',
              text: this.mensagemDeErro(erro, 'Não foi possível cadastrar o usuário.')
            });
          }
        });
    }
  }

  excluir(id: number): void {
    const usuarioLogado = this.authService.usuarioAtual;

    if (!usuarioLogado || !usuarioLogado.id) {
      Swal.fire({
        icon: 'warning',
        title: 'Sessão inválida',
        text: 'Usuário logado não identificado.'
      });
      return;
    }

    if (id === usuarioLogado.id) {
      Swal.fire({
        icon: 'warning',
        title: 'Ação não permitida',
        text: 'Você não pode excluir o usuário que está atualmente logado.'
      });
      return;
    }

    Swal.fire({
      title: 'Tem certeza?',
      text: 'Essa ação removerá o usuário permanentemente do banco de dados!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Sim, excluir!',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        this.usuarioService.delete(id, usuarioLogado.id).subscribe({
          next: () => {
            this.carregarUsuarios();
            Swal.fire({
              icon: 'success',
              title: 'Excluído!',
              text: 'Usuário removido com sucesso.',
              timer: 2000,
              showConfirmButton: false
            });
          },
          error: (erro) => {
            console.error('Erro ao excluir usuário:', erro.status, erro);
            Swal.fire({
              icon: 'error',
              title: 'Erro!',
              text: this.mensagemDeErro(erro, 'Não foi possível excluir o usuário.')
            });
          }
        });
      }
    });
  }

  private mensagemDeErro(erro: HttpErrorResponse, padrao: string): string {
    switch (erro.status) {
      case 0:
        return 'Não foi possível conectar ao servidor.';
      case 401:
        return 'Sessão expirada. Faça login novamente.';
      case 403:
        return 'Você não tem permissão para esta ação.';
      case 409:
        return erro?.error?.message || 'Já existe um usuário com esse nome ou login.';
      case 400:
        return erro?.error?.message || 'Dados inválidos. Verifique os campos.';
      default:
        return erro?.error?.message || padrao;
    }
  }
}
