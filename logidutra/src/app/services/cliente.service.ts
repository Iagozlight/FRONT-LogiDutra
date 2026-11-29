import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { cliente } from '../models/cliente';

@Injectable({
  providedIn: 'root'
})
export class ClienteService {

  private readonly API = 'http://localhost:8080/api/logidutra/cliente';
  private readonly http = inject(HttpClient);

  listAll(): Observable<cliente[]> {
    return this.http.get<cliente[]>(this.API).pipe(
      map(clientes => (Array.isArray(clientes) ? clientes : []).map(c => this.normalizarCliente(c)))
    );
  }

  findById(id: number): Observable<cliente> {
    return this.http.get<cliente>(`${this.API}/${id}`).pipe(
      map(c => this.normalizarCliente(c))
    );
  }

  create(novoCliente: cliente): Observable<cliente> {
    const payload = this.prepararPayloadParaSalvar(novoCliente);

    return this.http.post<cliente>(this.API, payload).pipe(
      map(c => this.normalizarCliente(c))
    );
  }

  update(id: number, clienteObj: cliente): Observable<cliente> {
    const payload = this.prepararPayloadParaSalvar(clienteObj);
    return this.http.put<cliente>(`${this.API}/${id}`, payload).pipe(
      map(c => this.normalizarCliente(c))
    );
  }

  updateParcial(id: number, clienteObj: Partial<cliente>): Observable<cliente> {
    const payload = this.prepararPayloadParaSalvar(clienteObj);
    return this.http.patch<cliente>(`${this.API}/${id}`, payload).pipe(
      map(c => this.normalizarCliente(c))
    );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API}/${id}`);
  }

  formatarCpf(valor: string): string {
    const digitos = (valor || '').replace(/\D/g, '').slice(0, 11);
    if (digitos.length > 9) {
      return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
    }
    if (digitos.length > 6) {
      return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`;
    }
    if (digitos.length > 3) {
      return `${digitos.slice(0, 3)}.${digitos.slice(3)}`;
    }
    return digitos;
  }

  formatarCep(valor: string): string {
    const digitos = (valor || '').replace(/\D/g, '').slice(0, 8);
    return digitos.length > 5 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : digitos;
  }

  formatarTelefone(valor: string): string {
    const digitos = (valor || '').replace(/\D/g, '').slice(0, 11);
    if (digitos.length === 11) {
      return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
    }
    if (digitos.length === 10) {
      return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
    }
    return digitos;
  }

  private prepararPayloadParaSalvar(c: Partial<cliente>): Partial<Pick<cliente, 'nome' | 'cpf' | 'telefone' | 'cep'>> {
    const payload: Partial<Pick<cliente, 'nome' | 'cpf' | 'telefone' | 'cep'>> = {};
    if (c.nome !== undefined) payload.nome = c.nome;
    if (c.cpf !== undefined) payload.cpf = this.formatarCpf(c.cpf);
    if (c.telefone !== undefined) payload.telefone = c.telefone;
    if (c.cep !== undefined) payload.cep = c.cep.replace(/\D/g, '');
    return payload;
  }

  private normalizarCliente(c: Partial<cliente>): cliente {
    return {
      id: Number(c.id) || 0,
      nome: c.nome ?? '',
      cpf: c.cpf ?? '',
      telefone: c.telefone ?? '',
      cep: c.cep ?? '',
      logradouro: c.logradouro ?? '',
      bairro: c.bairro ?? '',
      cidade: c.cidade ?? ''
    } as cliente;
  }
}
