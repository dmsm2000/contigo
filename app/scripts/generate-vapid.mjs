// Gera um par de chaves VAPID (as que identificam a app perante o serviço de push). Corre a partir de app/:
//   node scripts/generate-vapid.mjs
// Não instala nada e não envia nada para lado nenhum. A chave PRIVADA é um segredo: guarda-a só nos segredos do Supabase.
import { generateKeyPairSync } from 'node:crypto';

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const pub = publicKey.export({ format: 'jwk' });
const priv = privateKey.export({ format: 'jwk' });
const b64 = (value) => value; // o JWK já vem em base64url

// A chave pública, no formato que o navegador pede: 0x04 + x + y (65 bytes) em base64url.
const publicRaw = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, 'base64url'), Buffer.from(pub.y, 'base64url')]).toString('base64url');

console.log('VAPID_PUBLIC_KEY =', publicRaw);
console.log('VAPID_PRIVATE_KEY =', b64(priv.d));
console.log('\nA PÚBLICA pode ir para a app (e para mim). A PRIVADA só para os segredos do Supabase, nunca para o git nem para o chat.');
