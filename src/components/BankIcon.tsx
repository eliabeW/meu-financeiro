/**
 * Identidade visual do meio de pagamento, com imagens locais e ícones de fallback.
 */

import { Image, View } from 'react-native';
import { Barcode, CreditCard, Landmark } from 'lucide-react-native';
import { useFinance } from '../core/store';
// Arquivos estáticos locais: funcionam sem internet e podem ser incluídos no bundle.
const banks = {
  nubank: { image: require('../../assets/banks/nubank.png'), background: '#820AD1', padding: 0 },
  inter: { image: require('../../assets/banks/inter.png'), background: '#FFFFFF', padding: 5 },
  hipercard: { image: require('../../assets/banks/hipercard.png'), background: '#FFFFFF', padding: 4 },
};

// Escolhe o logotipo pela conta e usa um ícone genérico para meios sem imagem cadastrada.
export function BankIcon({ account, size = 44 }: { account: string; size?: number }) {
  const { colors } = useFinance();
  // Remove acentos e diferenças de caixa antes de comparar os nomes das contas.
  const key = account.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const bank = key.includes('nubank') || key === 'nu' ? banks.nubank : key === 'inter' || key === 'banco inter' ? banks.inter : key.includes('hipercard') ? banks.hipercard : null;
  const Generic = key === 'boleto' ? Barcode : key === 'debito' ? CreditCard : Landmark;
  return <View accessibilityLabel={account} style={{ width: size, height: size, borderRadius: 13, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: bank?.background ?? colors.soft, padding: bank?.padding ?? 0 }}>
    {bank ? <Image source={bank.image} accessibilityLabel={`Logo ${account}`} resizeMode="contain" style={{ width: '100%', height: '100%' }} /> : <Generic size={23} color={colors.accent} strokeWidth={1.8} />}
  </View>;
}
