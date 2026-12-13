/* ==========================================================================
   VendaPro — configuração do banco na nuvem (Supabase)

   Preencha os dois campos abaixo com os dados do SEU projeto Supabase:

     url     -> Project URL        (ex.: https://abcdefghijkl.supabase.co)
     anonKey -> anon public key    (chave pública, pode ficar aqui)

   Onde achar: no painel do Supabase, menu "Project Settings" (engrenagem)
   > "API" (ou "Data API"). Copie "Project URL" e "anon public".

   Enquanto os campos estiverem vazios, o site funciona em MODO LOCAL:
   cada aparelho guarda os próprios dados. Para compartilhar entre o celular
   e o computador, preencha os campos (ou abra o site com ?config=1 e cole
   os valores na tela que aparece).
   ========================================================================== */

window.NUVEM_CONFIG = {
  url: 'https://zempillcsowrssggsgbw.supabase.co',
  anonKey: 'sb_publishable_b5LPNUC1z77ClYkIqdAD9g_xpEBxE_r',
};
