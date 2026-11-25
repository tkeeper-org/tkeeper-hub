import type { PolicyFunctionContract } from '../model/policy-function-form.ts';

export const POLICY_FUNCTION_CONTRACTS: Record<string, PolicyFunctionContract> = {
  'effect.types': {
    signature: 'effect.types|||effects:list|list',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [{ label: 'Effects to check', type: 'list', widget: 'value' }]
  },
  'effect.has': {
    signature: 'effect.has|||effects:list,type:string|bool',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Effect', type: 'string', widget: 'effect-type' }
    ]
  },
  'effect.none': {
    signature: 'effect.none|||effects:list,type:string|bool',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Effect', type: 'string', widget: 'effect-type' }
    ]
  },
  'effect.one': {
    signature: 'effect.one|||effects:list,type:string|bool',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Effect', type: 'string', widget: 'effect-type' }
    ]
  },
  'effect.count': {
    signature: 'effect.count|||effects:list,type:string|int',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Effect', type: 'string', widget: 'effect-type' }
    ]
  },
  'effect.of': {
    signature: 'effect.of|||effects:list,type:string|list',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Effect', type: 'string', widget: 'effect-type' }
    ]
  },
  'effect.onlyTypes': {
    signature: 'effect.onlyTypes|||effects:list,allowedTypes:list|bool',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Allowed effects', type: 'list', widget: 'effect-types' }
    ]
  },
  'effect.any': {
    signature: 'effect.any|||effects:list,type:string,criteria:object|bool',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Effect', type: 'string', widget: 'effect-type' },
      { label: 'Matching properties', type: 'object', widget: 'effect-criteria' }
    ]
  },
  'effect.all': {
    signature: 'effect.all|||effects:list,type:string,criteria:object|bool',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Effect', type: 'string', widget: 'effect-type' },
      { label: 'Matching properties', type: 'object', widget: 'effect-criteria' }
    ]
  },
  'effect.values': {
    signature: 'effect.values|||effects:list,type:string,field:string|list',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Effect', type: 'string', widget: 'effect-type' },
      { label: 'Property', type: 'string', widget: 'effect-field' }
    ]
  },
  'effect.amount': {
    signature: 'effect.amount|||effects:list,type:string|bigint',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Effect', type: 'string', widget: 'effect-type' }
    ]
  },
  'effect.sum': {
    signature: 'effect.sum|||effects:list,type:string,field:string|bigint',
    family: 'effects',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Effects to check', type: 'list', widget: 'value' },
      { label: 'Effect', type: 'string', widget: 'effect-type' },
      { label: 'Property', type: 'string', widget: 'effect-field' }
    ]
  },
  'decimal.from': {
    signature: 'decimal.from|||value:any|decimal',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      {
        label: 'Value',
        type: 'any',
        widget: 'value',
        allowedTypes: ['string', 'int', 'uint', 'bigint', 'decimal', 'double']
      }
    ]
  },
  'decimal.compare': {
    signature: 'decimal.compare|||left:decimal,right:decimal|int',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'decimal', widget: 'value' },
      { label: 'Compared with', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.eq': {
    signature: 'decimal.eq|||left:decimal,right:decimal|bool',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'decimal', widget: 'value' },
      { label: 'Compared with', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.ne': {
    signature: 'decimal.ne|||left:decimal,right:decimal|bool',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'decimal', widget: 'value' },
      { label: 'Compared with', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.gt': {
    signature: 'decimal.gt|||left:decimal,right:decimal|bool',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'decimal', widget: 'value' },
      { label: 'Compared with', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.gte': {
    signature: 'decimal.gte|||left:decimal,right:decimal|bool',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'decimal', widget: 'value' },
      { label: 'Compared with', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.lt': {
    signature: 'decimal.lt|||left:decimal,right:decimal|bool',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'decimal', widget: 'value' },
      { label: 'Compared with', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.lte': {
    signature: 'decimal.lte|||left:decimal,right:decimal|bool',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'decimal', widget: 'value' },
      { label: 'Compared with', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.between': {
    signature: 'decimal.between|||value:decimal,min:decimal,max:decimal|bool',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'decimal', widget: 'value' },
      { label: 'Minimum (included)', type: 'decimal', widget: 'value' },
      { label: 'Maximum (included)', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.add': {
    signature: 'decimal.add|||left:decimal,right:decimal|decimal',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'decimal', widget: 'value' },
      { label: 'Add', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.sub': {
    signature: 'decimal.sub|||left:decimal,right:decimal|decimal',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Starting value', type: 'decimal', widget: 'value' },
      { label: 'Subtract', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.mul': {
    signature: 'decimal.mul|||left:decimal,right:decimal|decimal',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Amount', type: 'decimal', widget: 'value' },
      { label: 'Multiply by', type: 'decimal', widget: 'value' }
    ]
  },
  'decimal.div': {
    signature: 'decimal.div|||left:decimal,right:decimal|decimal',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Amount', type: 'decimal', widget: 'value' },
      { label: 'Divide by', type: 'decimal', widget: 'value', note: 'Must be different from zero.' }
    ]
  },
  'decimal.round': {
    signature: 'decimal.round|||value:decimal,scale:int|decimal',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Amount', type: 'decimal', widget: 'value' },
      { label: 'Decimal places', type: 'int', widget: 'value' }
    ]
  },
  'decimal.abs': {
    signature: 'decimal.abs|||value:decimal|decimal',
    family: 'decimal',
    receiverLabel: 'Value',
    arguments: [{ label: 'Value', type: 'decimal', widget: 'value' }]
  },
  'bigint.from': {
    signature: 'bigint.from|||value:any|bigint',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'any', widget: 'value', allowedTypes: ['string', 'int', 'uint', 'bigint', 'decimal'] }
    ]
  },
  'bigint.compare': {
    signature: 'bigint.compare|||left:bigint,right:bigint|int',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'bigint', widget: 'value' },
      { label: 'Compared with', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.eq': {
    signature: 'bigint.eq|||left:bigint,right:bigint|bool',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'bigint', widget: 'value' },
      { label: 'Compared with', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.ne': {
    signature: 'bigint.ne|||left:bigint,right:bigint|bool',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'bigint', widget: 'value' },
      { label: 'Compared with', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.gt': {
    signature: 'bigint.gt|||left:bigint,right:bigint|bool',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'bigint', widget: 'value' },
      { label: 'Compared with', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.gte': {
    signature: 'bigint.gte|||left:bigint,right:bigint|bool',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'bigint', widget: 'value' },
      { label: 'Compared with', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.lt': {
    signature: 'bigint.lt|||left:bigint,right:bigint|bool',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'bigint', widget: 'value' },
      { label: 'Compared with', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.lte': {
    signature: 'bigint.lte|||left:bigint,right:bigint|bool',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'bigint', widget: 'value' },
      { label: 'Compared with', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.between': {
    signature: 'bigint.between|||value:bigint,min:bigint,max:bigint|bool',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'bigint', widget: 'value' },
      { label: 'Minimum (included)', type: 'bigint', widget: 'value' },
      { label: 'Maximum (included)', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.add': {
    signature: 'bigint.add|||left:bigint,right:bigint|bigint',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'bigint', widget: 'value' },
      { label: 'Add', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.sub': {
    signature: 'bigint.sub|||left:bigint,right:bigint|bigint',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Starting value', type: 'bigint', widget: 'value' },
      { label: 'Subtract', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.mul': {
    signature: 'bigint.mul|||left:bigint,right:bigint|bigint',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Amount', type: 'bigint', widget: 'value' },
      { label: 'Multiply by', type: 'bigint', widget: 'value' }
    ]
  },
  'bigint.mod': {
    signature: 'bigint.mod|||left:bigint,right:bigint|bigint',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Whole number', type: 'bigint', widget: 'value' },
      { label: 'Divide by', type: 'bigint', widget: 'value', note: 'Must be different from zero.' }
    ]
  },
  'bigint.abs': {
    signature: 'bigint.abs|||value:bigint|bigint',
    family: 'bigint',
    receiverLabel: 'Value',
    arguments: [{ label: 'Value', type: 'bigint', widget: 'value' }]
  },
  'lists.isEmpty': {
    signature: 'lists.isEmpty|||value:list|bool',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [{ label: 'List', type: 'list', widget: 'value' }]
  },
  'lists.nonEmpty': {
    signature: 'lists.nonEmpty|||value:list|bool',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [{ label: 'List', type: 'list', widget: 'value' }]
  },
  'lists.size': {
    signature: 'lists.size|||value:list|int',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [{ label: 'List', type: 'list', widget: 'value' }]
  },
  'lists.first': {
    signature: 'lists.first|||value:list|any',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [{ label: 'List', type: 'list', widget: 'value' }]
  },
  'lists.last': {
    signature: 'lists.last|||value:list|any',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [{ label: 'List', type: 'list', widget: 'value' }]
  },
  'lists.contains': {
    signature: 'lists.contains|||values:list,candidate:any|bool',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [
      { label: 'List', type: 'list', widget: 'value' },
      { label: 'Value to find', type: 'any', widget: 'value' }
    ]
  },
  'lists.containsAny': {
    signature: 'lists.containsAny|||values:list,candidates:list|bool',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [
      { label: 'List', type: 'list', widget: 'value' },
      { label: 'Any of these values', type: 'list', widget: 'value' }
    ]
  },
  'lists.containsAll': {
    signature: 'lists.containsAll|||values:list,candidates:list|bool',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [
      { label: 'List', type: 'list', widget: 'value' },
      { label: 'Required values', type: 'list', widget: 'value' }
    ]
  },
  'lists.containsNone': {
    signature: 'lists.containsNone|||values:list,candidates:list|bool',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [
      { label: 'List', type: 'list', widget: 'value' },
      { label: 'Excluded values', type: 'list', widget: 'value' }
    ]
  },
  'lists.hasOnly': {
    signature: 'lists.hasOnly|||values:list,allowed:list|bool',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [
      { label: 'List', type: 'list', widget: 'value' },
      { label: 'Allowed values', type: 'list', widget: 'value' }
    ]
  },
  'lists.concat': {
    signature: 'lists.concat|||left:list,right:list|list',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [
      { label: 'List', type: 'list', widget: 'value' },
      { label: 'List to append', type: 'list', widget: 'value' }
    ]
  },
  'lists.without': {
    signature: 'lists.without|||values:list,excluded:list|list',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [
      { label: 'List', type: 'list', widget: 'value' },
      { label: 'Values to remove', type: 'list', widget: 'value' }
    ]
  },
  'lists.distinct': {
    signature: 'lists.distinct|||values:list|list',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [{ label: 'List', type: 'list', widget: 'value' }]
  },
  'ip.isValid': {
    signature: 'ip.isValid|||value:string|bool',
    family: 'network',
    receiverLabel: 'Value',
    arguments: [{ label: 'IP address', type: 'string', widget: 'value', placeholder: '10.1.2.3' }]
  },
  'ip.isV4': {
    signature: 'ip.isV4|||value:string|bool',
    family: 'network',
    receiverLabel: 'Value',
    arguments: [{ label: 'IP address', type: 'string', widget: 'value', placeholder: '10.1.2.3' }]
  },
  'ip.isV6': {
    signature: 'ip.isV6|||value:string|bool',
    family: 'network',
    receiverLabel: 'Value',
    arguments: [{ label: 'IP address', type: 'string', widget: 'value', placeholder: '10.1.2.3' }]
  },
  'ip.isPrivate': {
    signature: 'ip.isPrivate|||value:string|bool',
    family: 'network',
    receiverLabel: 'Value',
    arguments: [{ label: 'IP address', type: 'string', widget: 'value', placeholder: '10.1.2.3' }]
  },
  'ip.isPublic': {
    signature: 'ip.isPublic|||value:string|bool',
    family: 'network',
    receiverLabel: 'Value',
    arguments: [{ label: 'IP address', type: 'string', widget: 'value', placeholder: '10.1.2.3' }]
  },
  'ip.isLoopback': {
    signature: 'ip.isLoopback|||value:string|bool',
    family: 'network',
    receiverLabel: 'Value',
    arguments: [{ label: 'IP address', type: 'string', widget: 'value', placeholder: '10.1.2.3' }]
  },
  'ip.isLinkLocal': {
    signature: 'ip.isLinkLocal|||value:string|bool',
    family: 'network',
    receiverLabel: 'Value',
    arguments: [{ label: 'IP address', type: 'string', widget: 'value', placeholder: '10.1.2.3' }]
  },
  'cidr.matches': {
    signature: 'cidr.matches|||ip:string,cidr:string|bool',
    family: 'network',
    receiverLabel: 'Value',
    arguments: [
      { label: 'IP address', type: 'string', widget: 'value', placeholder: '10.1.2.3' },
      { label: 'Network', type: 'string', widget: 'value', placeholder: '10.0.0.0/8' }
    ]
  },
  'cidr.matchesAny': {
    signature: 'cidr.matchesAny|||ip:string,cidrs:list|bool',
    family: 'network',
    receiverLabel: 'Value',
    arguments: [
      { label: 'IP address', type: 'string', widget: 'value', placeholder: '10.1.2.3' },
      { label: 'Allowed networks', type: 'list', widget: 'value', placeholder: '10.0.0.0/8' }
    ]
  },
  'cidr.contains': {
    signature: 'cidr.contains|||cidr:string,ipOrCidr:string|bool',
    family: 'network',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Network', type: 'string', widget: 'value', placeholder: '10.0.0.0/8' },
      { label: 'Address or subnet', type: 'string', widget: 'value', placeholder: '10.1.2.3' }
    ]
  },
  'semver.isValid': {
    signature: 'semver.isValid|||value:string|bool',
    family: 'semver',
    receiverLabel: 'Value',
    arguments: [{ label: 'Value', type: 'string', widget: 'value', placeholder: '1.4.0' }]
  },
  'semver.compare': {
    signature: 'semver.compare|||left:string,right:string|int',
    family: 'semver',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'string', widget: 'value', placeholder: '1.4.0' },
      { label: 'Compared with', type: 'string', widget: 'value', placeholder: '1.4.0' }
    ]
  },
  'semver.eq': {
    signature: 'semver.eq|||left:string,right:string|bool',
    family: 'semver',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'string', widget: 'value', placeholder: '1.4.0' },
      { label: 'Compared with', type: 'string', widget: 'value', placeholder: '1.4.0' }
    ]
  },
  'semver.ne': {
    signature: 'semver.ne|||left:string,right:string|bool',
    family: 'semver',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'string', widget: 'value', placeholder: '1.4.0' },
      { label: 'Compared with', type: 'string', widget: 'value', placeholder: '1.4.0' }
    ]
  },
  'semver.gt': {
    signature: 'semver.gt|||left:string,right:string|bool',
    family: 'semver',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'string', widget: 'value', placeholder: '1.4.0' },
      { label: 'Compared with', type: 'string', widget: 'value', placeholder: '1.4.0' }
    ]
  },
  'semver.gte': {
    signature: 'semver.gte|||left:string,right:string|bool',
    family: 'semver',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'string', widget: 'value', placeholder: '1.4.0' },
      { label: 'Compared with', type: 'string', widget: 'value', placeholder: '1.4.0' }
    ]
  },
  'semver.lt': {
    signature: 'semver.lt|||left:string,right:string|bool',
    family: 'semver',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'string', widget: 'value', placeholder: '1.4.0' },
      { label: 'Compared with', type: 'string', widget: 'value', placeholder: '1.4.0' }
    ]
  },
  'semver.lte': {
    signature: 'semver.lte|||left:string,right:string|bool',
    family: 'semver',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'string', widget: 'value', placeholder: '1.4.0' },
      { label: 'Compared with', type: 'string', widget: 'value', placeholder: '1.4.0' }
    ]
  },
  'semver.between': {
    signature: 'semver.between|||value:string,min:string,max:string|bool',
    family: 'semver',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value', type: 'string', widget: 'value', placeholder: '1.4.0' },
      { label: 'Minimum (included)', type: 'string', widget: 'value', placeholder: '1.4.0' },
      { label: 'Maximum (included)', type: 'string', widget: 'value', placeholder: '1.4.0' }
    ]
  },
  'crypto.digest': {
    signature: 'crypto.digest|||value:any,algorithm:string|string',
    family: 'crypto',
    receiverLabel: 'Value',
    arguments: [
      {
        label: 'Data',
        type: 'any',
        widget: 'value',
        allowedTypes: ['string', 'bytes', 'list'],
        allowedListItems: ['int', 'uint'],
        note: 'Text is encoded as UTF-8. Binary data uses Base64; byte lists use whole numbers from −128 to 255.'
      },
      { label: 'Hash algorithm', type: 'string', widget: 'algorithm' }
    ]
  },
  'crypto.sha256': {
    signature: 'crypto.sha256|||value:any|string',
    family: 'crypto',
    receiverLabel: 'Value',
    arguments: [
      {
        label: 'Data',
        type: 'any',
        widget: 'value',
        allowedTypes: ['string', 'bytes', 'list'],
        allowedListItems: ['int', 'uint'],
        note: 'Text is encoded as UTF-8. Binary data uses Base64; byte lists use whole numbers from −128 to 255.'
      }
    ]
  },
  'crypto.sha512': {
    signature: 'crypto.sha512|||value:any|string',
    family: 'crypto',
    receiverLabel: 'Value',
    arguments: [
      {
        label: 'Data',
        type: 'any',
        widget: 'value',
        allowedTypes: ['string', 'bytes', 'list'],
        allowedListItems: ['int', 'uint'],
        note: 'Text is encoded as UTF-8. Binary data uses Base64; byte lists use whole numbers from −128 to 255.'
      }
    ]
  },
  'crypto.md5': {
    signature: 'crypto.md5|||value:any|string',
    family: 'crypto',
    receiverLabel: 'Value',
    arguments: [
      {
        label: 'Data',
        type: 'any',
        widget: 'value',
        allowedTypes: ['string', 'bytes', 'list'],
        allowedListItems: ['int', 'uint'],
        note: 'Text is encoded as UTF-8. Binary data uses Base64; byte lists use whole numbers from −128 to 255.'
      }
    ]
  },
  'crypto.hex': {
    signature: 'crypto.hex|||value:any|string',
    family: 'crypto',
    receiverLabel: 'Value',
    arguments: [
      {
        label: 'Data',
        type: 'any',
        widget: 'value',
        allowedTypes: ['string', 'bytes', 'list'],
        allowedListItems: ['int', 'uint'],
        note: 'Text that already contains complete hex bytes is normalized. Other text is encoded as UTF-8.'
      }
    ]
  },
  'crypto.isHex': {
    signature: 'crypto.isHex|||value:string|bool',
    family: 'crypto',
    receiverLabel: 'Value',
    arguments: [{ label: 'Data', type: 'string', widget: 'value' }]
  },
  'crypto.uuid': {
    signature: 'crypto.uuid|||value:string|string',
    family: 'crypto',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Identifier', type: 'string', widget: 'value', placeholder: '550e8400-e29b-41d4-a716-446655440000' }
    ]
  },
  'crypto.isUuid': {
    signature: 'crypto.isUuid|||value:string|bool',
    family: 'crypto',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Identifier', type: 'string', widget: 'value', placeholder: '550e8400-e29b-41d4-a716-446655440000' }
    ]
  },
  'crypto.uuidEq': {
    signature: 'crypto.uuidEq|||left:string,right:string|bool',
    family: 'crypto',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Identifier', type: 'string', widget: 'value', placeholder: '550e8400-e29b-41d4-a716-446655440000' },
      {
        label: 'Expected identifier',
        type: 'string',
        widget: 'value',
        placeholder: '550e8400-e29b-41d4-a716-446655440000'
      }
    ]
  },
  'time.now': { signature: 'time.now||||time', family: 'time', receiverLabel: 'Value', arguments: [] },
  'time.parse': {
    signature: 'time.parse|||value:any|time',
    family: 'time',
    receiverLabel: 'Value',
    arguments: [{ label: 'Date and time', type: 'time', widget: 'value' }]
  },
  'time.before': {
    signature: 'time.before|||left:time,right:time|bool',
    family: 'time',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Date and time', type: 'time', widget: 'value' },
      { label: 'Compared with', type: 'time', widget: 'value' }
    ]
  },
  'time.after': {
    signature: 'time.after|||left:time,right:time|bool',
    family: 'time',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Date and time', type: 'time', widget: 'value' },
      { label: 'Compared with', type: 'time', widget: 'value' }
    ]
  },
  'time.between': {
    signature: 'time.between|||value:time,start:time,end:time|bool',
    family: 'time',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Date and time', type: 'time', widget: 'value' },
      { label: 'From (included)', type: 'time', widget: 'value' },
      { label: 'Until (included)', type: 'time', widget: 'value' }
    ]
  },
  'time.durationSeconds': {
    signature: 'time.durationSeconds|||start:time,end:time|int',
    family: 'time',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Start', type: 'time', widget: 'value' },
      { label: 'End', type: 'time', widget: 'value' }
    ]
  },
  'time.ageSeconds': {
    signature: 'time.ageSeconds|||timestamp:time,now:time|int',
    family: 'time',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Event time', type: 'time', widget: 'value' },
      { label: 'Time to compare against', type: 'time', widget: 'value' }
    ]
  },
  'time.ageMinutes': {
    signature: 'time.ageMinutes|||timestamp:time,now:time|int',
    family: 'time',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Event time', type: 'time', widget: 'value' },
      { label: 'Time to compare against', type: 'time', widget: 'value' }
    ]
  },
  'time.ageHours': {
    signature: 'time.ageHours|||timestamp:time,now:time|int',
    family: 'time',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Event time', type: 'time', widget: 'value' },
      { label: 'Time to compare against', type: 'time', widget: 'value' }
    ]
  },
  'time.ageDays': {
    signature: 'time.ageDays|||timestamp:time,now:time|int',
    family: 'time',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Event time', type: 'time', widget: 'value' },
      { label: 'Time to compare against', type: 'time', widget: 'value' }
    ]
  },
  int: {
    signature: 'int|||value:any|int',
    family: 'conversion',
    receiverLabel: 'Value',
    arguments: [
      {
        label: 'Value to convert',
        type: 'any',
        widget: 'value',
        allowedTypes: ['int', 'uint', 'double', 'string', 'time']
      }
    ]
  },
  uint: {
    signature: 'uint|||value:any|uint',
    family: 'conversion',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value to convert', type: 'any', widget: 'value', allowedTypes: ['uint', 'int', 'double', 'string'] }
    ]
  },
  double: {
    signature: 'double|||value:any|double',
    family: 'conversion',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Value to convert', type: 'any', widget: 'value', allowedTypes: ['double', 'int', 'uint', 'string'] }
    ]
  },
  string: {
    signature: 'string|||value:any|string',
    family: 'conversion',
    receiverLabel: 'Value',
    arguments: [
      {
        label: 'Value to convert',
        type: 'any',
        widget: 'value',
        allowedTypes: ['string', 'int', 'uint', 'double', 'bool', 'bytes', 'time', 'duration']
      }
    ]
  },
  bytes: {
    signature: 'bytes|||value:any|bytes',
    family: 'conversion',
    receiverLabel: 'Value',
    arguments: [{ label: 'Value to convert', type: 'any', widget: 'value', allowedTypes: ['string', 'bytes'] }]
  },
  bool: {
    signature: 'bool|||value:any|bool',
    family: 'conversion',
    receiverLabel: 'Value',
    arguments: [{ label: 'Value to convert', type: 'any', widget: 'value', allowedTypes: ['bool', 'string'] }]
  },
  timestamp: {
    signature: 'timestamp|||value:any|time',
    family: 'conversion',
    receiverLabel: 'Value',
    arguments: [{ label: 'Value to convert', type: 'any', widget: 'value', allowedTypes: ['string', 'time', 'int'] }]
  },
  duration: {
    signature: 'duration|||value:any|duration',
    family: 'conversion',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Duration', type: 'any', widget: 'value', allowedTypes: ['string', 'duration'], placeholder: '3600s' }
    ]
  },
  dyn: {
    signature: 'dyn|||value:any|any',
    family: 'conversion',
    receiverLabel: 'Value',
    arguments: [{ label: 'Value to convert', type: 'any', widget: 'value' }]
  },
  type: {
    signature: 'type|||value:any|type',
    family: 'conversion',
    receiverLabel: 'Value',
    arguments: [{ label: 'Value to convert', type: 'any', widget: 'value' }]
  },
  size: {
    signature: 'size|||value:any|int',
    family: 'collection-size',
    receiverLabel: 'Value',
    arguments: [{ label: 'Text, binary data, list or group', type: 'any', widget: 'value' }]
  },
  has: {
    signature: 'has|||field:expression|bool',
    family: 'presence',
    receiverLabel: 'Value',
    arguments: [{ label: 'Field', type: 'expression', widget: 'presence' }]
  },
  'value.contains': {
    signature: 'value.contains|value|string|text:string|bool',
    family: 'text',
    receiverLabel: 'Text to check',
    arguments: [{ label: 'Text to find', type: 'string', widget: 'value' }]
  },
  'value.startsWith': {
    signature: 'value.startsWith|value|string|text:string|bool',
    family: 'text',
    receiverLabel: 'Text to check',
    arguments: [{ label: 'Required beginning', type: 'string', widget: 'value' }]
  },
  'value.endsWith': {
    signature: 'value.endsWith|value|string|text:string|bool',
    family: 'text',
    receiverLabel: 'Text to check',
    arguments: [{ label: 'Required ending', type: 'string', widget: 'value' }]
  },
  'value.matches': {
    signature: 'value.matches|value|string|pattern:string|bool',
    family: 'text',
    receiverLabel: 'Text to check',
    arguments: [{ label: 'Regular expression', type: 'string', widget: 'value', placeholder: '^[A-Z]{3}$' }]
  },
  matches: {
    signature: 'matches|||text:string,pattern:string|bool',
    family: 'text',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Text to check', type: 'string', widget: 'value' },
      { label: 'Regular expression', type: 'string', widget: 'value', placeholder: '^[A-Z]{3}$' }
    ]
  },
  'value.size': {
    signature: 'value.size|value|any||int',
    family: 'collection-size',
    receiverLabel: 'Value',
    arguments: []
  },
  'value.all': {
    signature: 'value.all|value|list|item:expression,condition:expression|bool',
    family: 'collection-rule',
    receiverLabel: 'List',
    arguments: [
      { label: 'Call each entry', type: 'expression', widget: 'binding' },
      { label: 'Entry must satisfy', type: 'expression', widget: 'predicate' }
    ]
  },
  'value.exists': {
    signature: 'value.exists|value|list|item:expression,condition:expression|bool',
    family: 'collection-rule',
    receiverLabel: 'List',
    arguments: [
      { label: 'Call each entry', type: 'expression', widget: 'binding' },
      { label: 'Entry must satisfy', type: 'expression', widget: 'predicate' }
    ]
  },
  'value.exists_one': {
    signature: 'value.exists_one|value|list|item:expression,condition:expression|bool',
    family: 'collection-rule',
    receiverLabel: 'List',
    arguments: [
      { label: 'Call each entry', type: 'expression', widget: 'binding' },
      { label: 'Entry must satisfy', type: 'expression', widget: 'predicate' }
    ]
  },
  'value.filter': {
    signature: 'value.filter|value|list|item:expression,condition:expression|list',
    family: 'collection-rule',
    receiverLabel: 'List',
    arguments: [
      { label: 'Call each entry', type: 'expression', widget: 'binding' },
      { label: 'Entry must satisfy', type: 'expression', widget: 'predicate' }
    ]
  },
  'value.map': {
    signature: 'value.map|value|list|item:expression,transformation:expression|list',
    family: 'collection-rule',
    receiverLabel: 'List',
    arguments: [
      { label: 'Call each entry', type: 'expression', widget: 'binding' },
      { label: 'Use this value from each entry', type: 'expression', widget: 'projection' }
    ]
  },
  'value.map.filtered': {
    signature: 'value.map|value|list|item:expression,condition:expression,transformation:expression|list',
    family: 'collection-rule',
    receiverLabel: 'List',
    arguments: [
      { label: 'Call each entry', type: 'expression', widget: 'binding' },
      { label: 'Entry must satisfy', type: 'expression', widget: 'predicate' },
      { label: 'Use this value from each entry', type: 'expression', widget: 'projection' }
    ]
  },
  'value.slice': {
    signature: 'value.slice|value|list|start:int,end:int|list',
    family: 'list-transform',
    receiverLabel: 'List',
    arguments: [
      { label: 'Start index (included)', type: 'int', widget: 'value', note: 'Count from zero.' },
      { label: 'End index (excluded)', type: 'int', widget: 'value', note: 'Count from zero.' }
    ]
  },
  'value.flatten': {
    signature: 'value.flatten|value|list||list',
    family: 'list-transform',
    receiverLabel: 'List',
    arguments: []
  },
  'value.reverse': {
    signature: 'value.reverse|value|list||list',
    family: 'list-transform',
    receiverLabel: 'List',
    arguments: []
  },
  'value.distinct': {
    signature: 'value.distinct|value|list||list',
    family: 'list-transform',
    receiverLabel: 'List',
    arguments: []
  },
  'value.sort': {
    signature: 'value.sort|value|list||list',
    family: 'list-transform',
    receiverLabel: 'List',
    arguments: []
  },
  'value.sortBy': {
    signature: 'value.sortBy|value|list|item:expression,key:expression|list',
    family: 'collection-rule',
    receiverLabel: 'List',
    arguments: [
      { label: 'Call each entry', type: 'expression', widget: 'binding' },
      { label: 'Order by', type: 'expression', widget: 'projection' }
    ]
  },
  'value.flatten.depth': {
    signature: 'value.flatten|value|list|depth:int|list',
    family: 'list-transform',
    receiverLabel: 'List',
    arguments: [{ label: 'Levels to flatten', type: 'int', widget: 'value', note: 'Count from zero.' }]
  },
  'lists.range': {
    signature: 'lists.range|||end:int|list',
    family: 'lists',
    receiverLabel: 'Value',
    arguments: [{ label: 'End (excluded)', type: 'int', widget: 'value' }]
  },
  'value.getFullYear': {
    signature: 'value.getFullYear|value|time||int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: []
  },
  'value.getFullYear.timezone': {
    signature: 'value.getFullYear|value|time|timezone:string|int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: [{ label: 'Timezone', type: 'string', widget: 'timezone' }]
  },
  'value.getMonth': {
    signature: 'value.getMonth|value|time||int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: []
  },
  'value.getMonth.timezone': {
    signature: 'value.getMonth|value|time|timezone:string|int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: [{ label: 'Timezone', type: 'string', widget: 'timezone' }]
  },
  'value.getDayOfYear': {
    signature: 'value.getDayOfYear|value|time||int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: []
  },
  'value.getDayOfYear.timezone': {
    signature: 'value.getDayOfYear|value|time|timezone:string|int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: [{ label: 'Timezone', type: 'string', widget: 'timezone' }]
  },
  'value.getDayOfMonth': {
    signature: 'value.getDayOfMonth|value|time||int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: []
  },
  'value.getDayOfMonth.timezone': {
    signature: 'value.getDayOfMonth|value|time|timezone:string|int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: [{ label: 'Timezone', type: 'string', widget: 'timezone' }]
  },
  'value.getDate': {
    signature: 'value.getDate|value|time||int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: []
  },
  'value.getDate.timezone': {
    signature: 'value.getDate|value|time|timezone:string|int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: [{ label: 'Timezone', type: 'string', widget: 'timezone' }]
  },
  'value.getDayOfWeek': {
    signature: 'value.getDayOfWeek|value|time||int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: []
  },
  'value.getDayOfWeek.timezone': {
    signature: 'value.getDayOfWeek|value|time|timezone:string|int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: [{ label: 'Timezone', type: 'string', widget: 'timezone' }]
  },
  'value.getHours': {
    signature: 'value.getHours|value|time||int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: []
  },
  'value.getHours.timezone': {
    signature: 'value.getHours|value|time|timezone:string|int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: [{ label: 'Timezone', type: 'string', widget: 'timezone' }]
  },
  'value.getMinutes': {
    signature: 'value.getMinutes|value|time||int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: []
  },
  'value.getMinutes.timezone': {
    signature: 'value.getMinutes|value|time|timezone:string|int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: [{ label: 'Timezone', type: 'string', widget: 'timezone' }]
  },
  'value.getSeconds': {
    signature: 'value.getSeconds|value|time||int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: []
  },
  'value.getSeconds.timezone': {
    signature: 'value.getSeconds|value|time|timezone:string|int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: [{ label: 'Timezone', type: 'string', widget: 'timezone' }]
  },
  'value.getMilliseconds': {
    signature: 'value.getMilliseconds|value|time||int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: []
  },
  'value.getMilliseconds.timezone': {
    signature: 'value.getMilliseconds|value|time|timezone:string|int',
    family: 'calendar',
    receiverLabel: 'Date and time',
    arguments: [{ label: 'Timezone', type: 'string', widget: 'timezone' }]
  },
  'duration.getHours': {
    signature: 'value.getHours|value|duration||int',
    family: 'duration',
    receiverLabel: 'Duration',
    arguments: []
  },
  'duration.getMinutes': {
    signature: 'value.getMinutes|value|duration||int',
    family: 'duration',
    receiverLabel: 'Duration',
    arguments: []
  },
  'duration.getSeconds': {
    signature: 'value.getSeconds|value|duration||int',
    family: 'duration',
    receiverLabel: 'Duration',
    arguments: []
  },
  'duration.getMilliseconds': {
    signature: 'value.getMilliseconds|value|duration||int',
    family: 'duration',
    receiverLabel: 'Duration',
    arguments: []
  },
  'payment.payeeIs': {
    signature: 'payment.payeeIs|payment|object|merchant:object|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [{ label: 'Merchant', type: 'object', widget: 'identity', group: 'merchants' }]
  },
  'payment.methodIs': {
    signature: 'payment.methodIs|payment|object|method:object|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [{ label: 'Payment method', type: 'object', widget: 'identity', group: 'methods' }]
  },
  'checkout.merchantIs': {
    signature: 'checkout.merchantIs|checkout|object|merchant:object|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [{ label: 'Merchant', type: 'object', widget: 'identity', group: 'merchants' }]
  },
  'payment.amountAtMost': {
    signature: 'payment.amountAtMost|payment|object|limit:string,currency:string|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Maximum amount', type: 'decimal', widget: 'value', placeholder: '100.00' },
      { label: 'Currency', type: 'string', widget: 'currency', placeholder: 'USD' }
    ]
  },
  'payment.amountAtLeast': {
    signature: 'payment.amountAtLeast|payment|object|limit:string,currency:string|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Minimum amount', type: 'decimal', widget: 'value', placeholder: '100.00' },
      { label: 'Currency', type: 'string', widget: 'currency', placeholder: 'USD' }
    ]
  },
  'payment.amountEquals': {
    signature: 'payment.amountEquals|payment|object|amount:string,currency:string|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Exact amount', type: 'decimal', widget: 'value', placeholder: '100.00' },
      { label: 'Currency', type: 'string', widget: 'currency', placeholder: 'USD' }
    ]
  },
  'request.totalAtMost': {
    signature: 'request.totalAtMost|request|object|limit:string,currency:string|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Maximum amount', type: 'decimal', widget: 'value', placeholder: '100.00' },
      { label: 'Currency', type: 'string', widget: 'currency', placeholder: 'USD' }
    ]
  },
  'delegation.merchantsLimitedTo': {
    signature: 'delegation.merchantsLimitedTo|delegation|object|merchants:list:object|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [{ label: 'Allowed merchants', type: 'list', widget: 'identities', group: 'merchants' }]
  },
  'delegation.payeesLimitedTo': {
    signature: 'delegation.payeesLimitedTo|delegation|object|merchants:list:object|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [{ label: 'Allowed merchants', type: 'list', widget: 'identities', group: 'merchants' }]
  },
  'delegation.methodsLimitedTo': {
    signature: 'delegation.methodsLimitedTo|delegation|object|methods:list:object|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [{ label: 'Allowed payment methods', type: 'list', widget: 'identities', group: 'methods' }]
  },
  'delegation.maxAmountAtMost': {
    signature: 'delegation.maxAmountAtMost|delegation|object|limit:string,currency:string|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [
      { label: 'Maximum amount', type: 'decimal', widget: 'value', placeholder: '100.00' },
      { label: 'Currency', type: 'string', widget: 'currency', placeholder: 'USD' }
    ]
  },
  'delegation.hasOnlyConstraints': {
    signature: 'delegation.hasOnlyConstraints|delegation|object|constraints:list:string|bool',
    family: 'payments',
    receiverLabel: 'Value',
    arguments: [{ label: 'Allowed future constraints', type: 'list', widget: 'constraints' }]
  }
};
