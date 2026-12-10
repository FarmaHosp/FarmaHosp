# 🏥 FarmaHosp — Sistema de Gestão e Dispensação de Medicamentos Hospitalares

![Status](https://img.shields.io/badge/Status-Concluído%20(MVP)-success)
![Programa](https://img.shields.io/badge/Bootcamp-1000DEVs%20%7C%20SoulCode-0f4c81)
![Node.js](https://img.shields.io/badge/Node.js-Express%20%2B%20TypeScript-339933?logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-336791?logo=postgresql&logoColor=white)

> Projeto de conclusão desenvolvido no âmbito do programa **1000DEVs – Talentos para o Bem**, iniciativa patrocinada por **Johnson & Johnson** e **Hospital Israelita Albert Einstein**, com execução da **SoulCode Academy**.

---

## 📋 Sobre o Projeto

O **FarmaHosp** é uma aplicação web *Full Stack* projetada para modernizar, automatizar e rastrear o controle de estoque e a dispensação de medicamentos em ambientes hospitalares. 

A plataforma substitui controles manuais por um fluxo digital integrado que permite acompanhar indicadores operacionais em tempo real, gerenciar lotes e preços de fármacos, visualizar prescrições médicas organizadas por ala e leito e registrar dispensações com baixa automática no estoque vinculadas à matrícula do profissional responsável.

### 🔗 Links do Projeto
* **Repositório Oficial:** [github.com/FarmaHosp/FarmaHosp](https://github.com/FarmaHosp/FarmaHosp)
* **API Backend em Produção (Render):** [farmahosp-bh74.onrender.com](https://farmahosp-bh74.onrender.com)

---

## ✨ Funcionalidades Principais

* **Dashboard Operacional (KPIs):** Visualização rápida do total de unidades em estoque, alertas de validade, itens com baixo estoque, total de dispensações diárias, gráfico percentual por categoria terapêutica e fila de prescrições pendentes por leito.
* **Autenticação de Colaboradores:** Login operacional realizado por meio de **matrícula** (ex.: `FARM002`) e **senha**, garantindo a rastreabilidade do operador em cada movimentação. *(Nota: Implementado em nível de validação funcional no MVP, com evolução planejada para JWT e criptografia).*
* **Catálogo e Controle de Estoque:** Cadastro, listagem, busca por ID ou nome, edição e remoção (CRUD) de medicamentos, controlando lote, quantidade disponível e valor unitário.
* **Prescrições por Leito:** Recebimento e filtragem de prescrições médicas pendentes vinculadas aos leitos hospitalares (alimentadas via simulador de API médica externa).
* **Dispensação de Medicamentos:** Registro de saída de fármacos vinculados a uma prescrição médica, com cálculo automático do valor total da operação e dedução imediata no estoque.
* **Histórico Rastreável:** Consulta detalhada de todas as dispensações efetuadas, exibindo data/hora, leito, funcionário responsável, medicamentos entregues e valores.
* **Módulo de Notificações (Backend):** Estrutura base de rotas e repositório implementada no servidor (`/notificacoes`) para futuras integrações de alertas em tempo real na interface.

---

## 🛠️ Tecnologias Utilizadas

### Frontend
* **HTML5** (estrutura semântica e acessível)
* **CSS3** (identidade visual dedicada, layout responsivo e componentes de interface)
* **JavaScript (ES6+)** (manipulação do DOM, filtros dinâmicos, gráficos/KPIs e consumo assíncrono via `Fetch API`)

### Backend & Banco de Dados
* **Node.js** & **Express.js**
* **TypeScript**
* **PostgreSQL** (integrado via driver nativo `pg` / *node-postgres*)
* **Middlewares & Utilitários:** `cors` e `dotenv`

---

## 🗂️ Estrutura do Repositório

```text
FarmaHosp/
├── backend/
│   ├── src/
│   │   ├── database/          # Configuração de conexão (db.ts) e inicialização (initDatabase.ts)
│   │   ├── modules/
│   │   │   ├── dispensacoes/  # Rotas, repositório e tipagens de dispensação
│   │   │   ├── funcionarios/  # Autenticação (matrícula/senha) e gestão de colaboradores
│   │   │   ├── medicamentos/  # CRUD de catálogo, lotes e controle de estoque
│   │   │   ├── notificacoes/  # Estrutura base de alertas (implementada no backend)
│   │   │   └── prescricoes/   # Gestão de prescrições médicas por leito e pendentes
│   │   └── server.ts          # Ponto de entrada da API Express
│   ├── package.json
│   └── tsconfig.json
├── frontend/                  # Telas HTML, folhas de estilo CSS e scripts JS (Login, Início, Catálogo, Dispensação, Histórico)
└── banco/                     # Scripts SQL de criação e povoamento inicial (dados sintéticos)
```

---

## 🔌 Principais Endpoints da API

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `POST` | `/funcionarios/login` | Autentica um colaborador via `matricula` e `senha` |
| `GET` | `/funcionarios` | Lista os colaboradores cadastrados |
| `GET` | `/medicamentos` | Lista todos os medicamentos em estoque |
| `GET` | `/medicamentos/:id` | Busca um medicamento específico pelo ID |
| `POST` | `/medicamentos` | Cadastra um novo medicamento no catálogo |
| `PUT` | `/medicamentos/:id` | Atualiza dados ou saldo de um medicamento |
| `DELETE` | `/medicamentos/:id` | Remove um medicamento do catálogo |
| `GET` | `/prescricoes` | Lista todas as prescrições registradas |
| `GET` | `/prescricoes/pendentes` | Filtra prescrições aguardando dispensação |
| `POST` | `/prescricoes` | Registra uma nova prescrição médica por leito |
| `GET` | `/dispensacoes` | Retorna o histórico completo de dispensações |
| `POST` | `/dispensacoes` | Registra uma dispensação e realiza baixa no estoque |

---

## 🚀 Como Executar o Projeto Localmente

### Pré-requisitos
* [Node.js](https://nodejs.org/) (v18 ou superior)
* [PostgreSQL](https://www.postgresql.org/) instalado e em execução

### 1. Clonar o repositório
```bash
git clone https://github.com/FarmaHosp/FarmaHosp.git
cd FarmaHosp
```

### 2. Configurar e iniciar o Backend
```bash
cd backend
npm install
```

Crie um arquivo `.env` na raiz da pasta `backend` com as credenciais do seu banco PostgreSQL:
```env
PORT=3000
DATABASE_URL=postgres://usuario:senha@localhost:5432/farmahosp
```

Compile e inicie o servidor:
```bash
npm run build
npm start
```
*(Ou utilize `npm run dev` caso esteja executando em ambiente de desenvolvimento).*

### 3. Executar o Frontend
Abra a pasta `frontend/` e execute o arquivo `index.html` (ou `login.html`) utilizando uma extensão de servidor local como o **Live Server** no VS Code, certificando-se de que a URL base da API nos scripts aponte para `http://localhost:3000` ou para o servidor em produção (`https://farmahosp-bh74.onrender.com`).

---

## 👥 Equipe de Desenvolvimento

Integrantes listados em ordem alfabética:

* **Arthur Rodrigues** — QA (Garantia de Qualidade, Testes Funcionais & Revisão Documental)
* **Francisco José** — Desenvolvimento Backend, Banco de Dados & Deploy
* **Guilherme Brito** — Desenvolvimento Frontend (Histórico & Login)
* **Julia Carvalho** — Desenvolvimento Frontend (Inicio, Catálogo & Dispensação)
* **Railana Ramos** — Desenvolvimento Frontend (Dashboard KPIs & Login)
* **Robson Ferreira** — Desenvolvimento Backend, Banco de Dados

---

## 📄 Licença

Este projeto foi desenvolvido exclusivamente para fins educacionais no programa **1000DEVs – SoulCode Academy**.
