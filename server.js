import Fastify from 'fastify'
import cors from '@fastify/cors'
import pkg from 'pg'

const { Pool } = pkg

const app = Fastify({ logger: true })

// Configuração de CORS (permitindo qualquer origem para facilitar o desenvolvimento)
app.register(cors, { origin: '*' })

// Pool de conexão do Postgres
const pool = new Pool({
  user: 'postgres',
  password: 'senai',
  host: 'localhost',
  port: 5432,
  database: 'familia'
})

// 🚀 ROTA: Criar um formulário
app.post('/formularios', async (request, reply) => {
  const { nome_formulario, nome_aluno } = request.body
  const result = await pool.query(
    'INSERT INTO formularios (nome_formulario, nome_aluno) VALUES ($1, $2) RETURNING *',
    [nome_formulario, nome_aluno]
  )
  return reply.status(201).send(result.rows[0])
})

// 🚀 ROTA: Listar todos os formulários (Para o familiar escolher)
app.get('/formularios', async (request, reply) => {
  const result = await pool.query('SELECT * FROM formularios')
  return result.rows
})

// 🚀 ROTA: Criar questões para um formulário
app.post('/questoes', async (request, reply) => {
  const { formulario_id, pergunta, opcao_a, opcao_b, opcao_c, opcao_d, resposta_correta } = request.body
  const result = await pool.query(
    'INSERT INTO questoes (formulario_id, pergunta, opcao_a, opcao_b, opcao_c, opcao_d, resposta_correta) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
    [formulario_id, pergunta, opcao_a, opcao_b, opcao_c, opcao_d, resposta_correta]
  )
  return reply.status(201).send(result.rows[0])
})

// 🚀 ROTA: Buscar questões de um formulário específico (SEM retornar a resposta correta para o front!)
app.get('/formularios/:id/questoes', async (request, reply) => {
  const { id } = request.params
  const result = await pool.query(
    'SELECT id, pergunta, opcao_a, opcao_b, opcao_c, opcao_d FROM questoes WHERE formulario_id = $1', 
    [id]
  )
  return result.rows
})

// 🚀 ROTA: Receber as respostas do pai/familiar e calcular pontuação
app.post('/tentativas', async (request, reply) => {
  const { formulario_id, nome_parente, respostas } = request.body
  
  // Busca o "gabarito" no banco de dados
  const questoesQuery = await pool.query(
    'SELECT id, resposta_correta FROM questoes WHERE formulario_id = $1', 
    [formulario_id]
  )
  const gabarito = questoesQuery.rows
  
  let pontuacao = 0
  
  // Cálculo de acertos (Lógica de Negócio)
  for (const resp of respostas) {
    const questao = gabarito.find(q => q.id === resp.questao_id)
    if (questao && questao.resposta_correta === resp.resposta) {
      pontuacao++
    }
  }

  // Salvar a tentativa
  const insertResult = await pool.query(
    'INSERT INTO tentativas (formulario_id, nome_parente, pontuacao) VALUES ($1, $2, $3) RETURNING *',
    [formulario_id, nome_parente, pontuacao]
  )
  
  return reply.status(201).send(insertResult.rows[0])
})

// 🚀 ROTA: Retornar o Ranking de um formulário
app.get('/formularios/:id/ranking', async (request, reply) => {
  const { id } = request.params
  const result = await pool.query(
    'SELECT nome_parente, pontuacao FROM tentativas WHERE formulario_id = $1 ORDER BY pontuacao DESC',
    [id]
  )
  return result.rows
})

// Iniciar o servidor
app.listen({ port: 3000 }, (err, address) => {
  if (err) {
    console.error(err)
    process.exit(1)
  }
  console.log(`Servidor rodando com Clean Setup em ${address} 🛠️`)
})