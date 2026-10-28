# Roteiro de 5 minutos: Glow Beauty (SATHON 2026)

Escrito para ser falado pela Fabiana. Cerca de 650 palavras, em ritmo calmo. Cada bloco indica o slide e o tempo.

**Principal funcionalidade:** agendamento online sem conflito de horário, feito pela cliente sem precisar ligar.

**Diferencial:** as regras mais importantes (quem vê cada dado e o horário único) são garantidas pelo banco de dados, não pela tela. Por isso continuam valendo mesmo com 200 pessoas tentando ao mesmo tempo. Além disso, o assistente de IA só usa informações públicas da clínica.

---

## 0:00 a 0:30 | Slide 1 (capa)

"Boa tarde. Eu sou a Fabiana e apresento o Glow Beauty, um sistema de agendamento para clínicas de estética. A ideia cabe em uma frase: agenda sem conflito, com os dados de cada clínica protegidos."

## 0:30 a 1:15 | Slide 2 (problema)

"Hoje muita clínica pequena agenda por telefone, mensagem e caderno. Isso gera três problemas: dois clientes marcados no mesmo horário com o mesmo profissional, a equipe sem aviso quando entra um agendamento novo, e dados de clientes sem controle de quem pode ver. Eu conheço esse dia a dia de perto, e é daí que veio o projeto."

*(Se a clínica parceira der um caso real, conte aqui em uma frase. Sem número inventado.)*

## 1:15 a 2:15 | Slides 5 e 6 (vídeo e aviso no Telegram) (principal funcionalidade)

"A principal funcionalidade é o agendamento online. A cliente abre a página, escolhe o serviço, o profissional e o horário, e confirma. Não precisa de login. Na hora, a clínica recebe um aviso no Telegram, e o agendamento aparece no painel para confirmar.

Na mesma página tem um assistente de IA. A cliente pergunta o endereço, o horário ou o preço de um procedimento, e ele responde. Ele usa só informações públicas da clínica. Nenhum dado de cliente chega à IA.

Para a clínica, o painel tem agenda, clientes, financeiro, estoque e relatórios que exportam para Excel e PDF."

*(Depois do vídeo, mostre o slide do Telegram: "Assim que a cliente confirma, o aviso chega no celular da clínica. A gravação não espera o envio, e se falhar o sistema tenta de novo 3 vezes.")*

*(Aqui entra o vídeo acelerado, de 60 a 90 segundos, com comentários ao vivo.)*

## 2:15 a 3:30 | Slides 3 e 4 (arquitetura, modelagem e regras)

*(Se preferir mostrar a arquitetura antes da demonstração, troque a ordem dos blocos; o texto funciona nas duas.)*

"Por trás, a tela é em React e roda como aplicativo no celular. O banco é o Supabase, com PostgreSQL.

O modelo é simples: tudo gira em torno do agendamento, que liga cliente, profissional e serviço. Todas as tabelas têm o identificador da clínica.

E aqui está o que eu considero o diferencial: as regras de negócio estão no banco. Primeira, cada clínica só enxerga os próprios dados. Segunda, um profissional não pode ter dois agendamentos ativos no mesmo dia e hora, e cancelar libera o horário. Terceira, todo agendamento novo entra numa fila e é enviado ao Telegram, com três novas tentativas se falhar. Se a regra está só na tela, duas pessoas clicando juntas furam a regra. No banco, não."

## 3:30 a 4:30 | Slide 7 (como validamos)

"Para provar isso, eu testei. Coloquei 200 usuários virtuais tentando o mesmo horário ao mesmo tempo: só 1 agendamento foi aceito, com resposta mediana de 729 milissegundos. Testei o isolamento entre clínicas: zero vazamentos. E testei o assistente com 16 perguntas, incluindo perguntas fora do assunto e tentativas de enganar a IA: acertou as 16, em menos de 2 segundos.

Agora falta a parte humana: aplicar o teste de usabilidade com profissionais reais de estética de Pelotas."

## 4:30 a 5:00 | Slide 8 (próximos passos e encerramento)

"Em novembro, refinamento e o teste de usabilidade. Em dezembro, entrega final e Demo Day. O sistema já está publicado e funcionando, e o QR code leva até ele. Obrigada, e fico à disposição para as perguntas."

---

## Se a banca perguntar

- **Por que o horário único no banco e não na tela?** Porque a tela não enxerga outra pessoa clicando ao mesmo tempo. O banco é o único ponto por onde tudo passa.
- **A IA acessa dados de clientes?** Não. Ela só lê serviços, preços, endereço, telefone e horário, que já são públicos na página.
- **E se a IA errar?** Ela é instruída a responder só com o que está no cadastro e, na dúvida, orientar a falar com a clínica. Nos testes, recusou as 4 perguntas fora do escopo.
- **Quantas pessoas usaram?** O teste de usabilidade está em andamento, com duas profissionais reais. É uma amostra pequena, então será análise qualitativa.
- **Por que Telegram e não WhatsApp?** O Telegram tem API gratuita e simples para o aviso à clínica. O WhatsApp exige conta comercial paga.

## Se o tempo for menor ou o vídeo ficar com 3 minutos

Corte o bloco 4:30 a 5:00 para uma frase e reduza o bloco 3:30 a 4:30 para os números de concorrência. O vídeo de 3 minutos sozinho já cobre a funcionalidade principal.
