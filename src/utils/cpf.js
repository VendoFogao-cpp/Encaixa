// Validação de formato/dígito verificador de CPF (algoritmo público padrão)
function limparCpf(cpf) {
  return String(cpf || '').replace(/\D/g, '');
}

function cpfValido(cpfBruto) {
  const cpf = limparCpf(cpfBruto);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false; // todos os dígitos iguais

  const calcDigito = (base) => {
    let soma = 0;
    let peso = base.length + 1;
    for (const d of base) {
      soma += parseInt(d, 10) * peso;
      peso--;
    }
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  const d1 = calcDigito(cpf.slice(0, 9));
  const d2 = calcDigito(cpf.slice(0, 9) + d1);

  return cpf === cpf.slice(0, 9) + String(d1) + String(d2);
}

function formatarCpf(cpfBruto) {
  const cpf = limparCpf(cpfBruto);
  if (cpf.length !== 11) return cpfBruto;
  return `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`;
}

module.exports = { limparCpf, cpfValido, formatarCpf };
