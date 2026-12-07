# Meu Rebanho

Primeira etapa do sistema de cadastro de animais, feita para celular e computador.

## Demonstração

Abra `index.html` no navegador para testar o cadastro, a lista e a ficha. Use **Novo animal** para adicionar uma vaca, novilha, bezerro ou boi. O número do brinco é obrigatório, aceita zeros à esquerda e não pode se repetir; o nome é opcional.

Pesquise por nome ou brinco e toque em um animal para ver a ficha. A ficha também permite editar ou excluir o cadastro.

## Acesso online e atualizações

- **App:** https://souzadev1.github.io/app-rural/
- **Código-fonte:** https://github.com/SouzaDev1/app-rural

As alterações publicadas na branch `main` são implantadas pelo GitHub Pages. Aguarde a implantação terminar e abra o app novamente com internet para receber a versão mais recente.

## Instalação no celular

O app está preparado para instalação pelo endereço HTTPS acima e para uso offline depois do primeiro acesso. Abrir o arquivo diretamente no computador serve para demonstração, mas não libera a instalação nem o funcionamento offline.

- **Android:** abra o endereço HTTPS no Chrome e escolha **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone:** abra o endereço HTTPS no Safari, toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.

Você e seu primo podem instalar o mesmo endereço, mas os cadastros ficam separados em cada aparelho e não são sincronizados. Se o navegador ou os dados do app forem apagados, os cadastros locais também podem ser perdidos.

## Testes feitos nesta etapa

- Cadastro com brinco `012` mantém o zero inicial e mostra o número na lista.
- Animal sem nome pode ser cadastrado.
- Busca localiza o animal pelo nome e pelo número do brinco.
- Um brinco já usado não pode ser cadastrado novamente.
- Edição e exclusão atualizam a lista e o total.
