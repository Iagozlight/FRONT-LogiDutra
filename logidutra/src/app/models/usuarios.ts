export class usuario {
  id!: number;
  nome!: string;
  senha?: string;
  idade!: number;
  role!: string;
  status?: string;
  login!: string;

  constructor(
    id: number = 0,
    nome: string = '',
    senha?: string,
    idade: number = 0,
    role: string = '',
    status?: string,
    login: string = ''
  ) {
    this.id = id;
    this.nome = nome;
    this.senha = senha;
    this.idade = idade;
    this.role = role;
    this.status = status;
    this.login = login;
  }

}
