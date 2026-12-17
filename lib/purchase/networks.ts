import type { NetworkId } from './phone'

export interface NetworkMeta { id: NetworkId; name: string; logo: any; hex: string }

/** Same four networks and brand colours as the web (the picker tints its selected pill with the network colour). */
export const NETWORKS: NetworkMeta[] = [
  { id: 'mtn', name: 'MTN', logo: require('../../assets/services/mtn.png'), hex: '#ffcc00' },
  { id: 'airtel', name: 'Airtel', logo: require('../../assets/services/airtel.png'), hex: '#ed1c24' },
  { id: 'glo', name: 'Glo', logo: require('../../assets/services/glo.png'), hex: '#50b545' },
  { id: '9mobile', name: '9mobile', logo: require('../../assets/services/9mobile.png'), hex: '#009688' },
]

export function networkMeta(id: string | null | undefined): NetworkMeta {
  return NETWORKS.find((n) => n.id === (id === 'etisalat' ? '9mobile' : id)) ?? NETWORKS[0]
}
