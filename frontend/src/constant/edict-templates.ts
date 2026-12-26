import type { PolicyTemplate } from '../model/policy.ts';

export const EDICT_TEMPLATES: PolicyTemplate[] = [
  {
    "id": "typed-purchase",
    "type": "custom",
    "source": "language \"edict-v1\"\n\nauthority \"typed-purchase\" {\n    intent = \"custom\"\n    version = \"1\"\n    title = \"Purchase limit\"\n\n    input request {\n        recipient: Text\n        currency: Text\n        amount: Number\n        urgent: Boolean = false\n    }\n\n    policy \"purchase-limit\" {\n        deny \"urgent-purchase\" if (request.urgent)\n        allow \"office-purchase\" when {\n            request.recipient == \"office-shop\"\n            request.currency == \"USD\"\n            request.amount > 0\n            request.amount <= 100.00\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "typed-approvals",
    "type": "custom",
    "source": "language \"edict-v1\"\n\nauthority \"typed-approvals\" {\n    intent = \"custom\"\n    version = \"1\"\n    title = \"Purchase with approval\"\n\n    input request {\n        recipient: Text\n        currency: Text\n        amount: Number\n        urgent: Boolean = false\n    }\n\n    approver manager {\n        type = \"public-key\"\n        id = \"manager\"\n        algorithm = \"ED25519\"\n        publicKey64 = \"11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=\"\n    }\n\n    policy \"purchase-limit\" {\n        deny \"urgent-purchase\" if (request.urgent)\n        require manager when {\n            request.recipient == \"office-shop\"\n            request.currency == \"USD\"\n            request.amount > 30.00\n            request.amount <= 100.00\n        }\n        allow \"office-purchase\" when {\n            request.recipient == \"office-shop\"\n            request.currency == \"USD\"\n            request.amount > 0\n            request.amount <= 100.00\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "evm-transfer",
    "type": "evm.transaction",
    "source": "language \"edict-v1\"\n\nauthority \"evm-transfer\" {\n    intent = \"evm.transaction\"\n    version = \"1\"\n    title = \"Mainnet USDC transfer limit\"\n\n    config {\n        chainId = 1\n    }\n\n    contract token: evm {\n        address = \"0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48\"\n        fn transfer(to: address, amount: uint256)\n    }\n\n    policy \"test-evm-mainnet-usdc-transfer\" {\n        allow \"allow-small-usdc-transfer\" when {\n            transaction.chainId == 1\n            transaction.value == 0\n            token.transfer.amount <= 100000000\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "evm-7702",
    "type": "evm.7702",
    "source": "authority \"evm-7702\" {\n    intent = \"evm.7702\"\n    version = \"1\"\n\n    config {\n        chainId = 1\n    }\n\n    policy \"delegate\" {\n        allow when {\n            address == \"0xcccccccccccccccccccccccccccccccccccccccc\"\n            nonce <= 7\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "evm-2612",
    "type": "evm.2612",
    "source": "authority \"evm-2612\" {\n    intent = \"evm.2612\"\n    version = \"1\"\n\n    config {\n        chainId = 1\n    }\n\n    policy \"permit\" {\n        allow when {\n            domain.name == \"Ether Mail\"\n            domain.version == \"1\"\n            domain.verifyingContract == \"0xcccccccccccccccccccccccccccccccccccccccc\"\n            spender == \"0xabbacadaba000000000000000000000000000000\"\n            value <= 123\n            deadline <= 9999999999\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "evm-3009",
    "type": "evm.3009",
    "source": "authority \"evm-3009\" {\n    intent = \"evm.3009\"\n    version = \"1\"\n\n    config {\n        chainId = 1\n    }\n\n    policy \"authorization\" {\n        allow \"transfer\" when {\n            operation in [\"transferWithAuthorization\", \"receiveWithAuthorization\"]\n            domain.name == \"Ether Mail\"\n            domain.version == \"1\"\n            domain.verifyingContract == \"0xcccccccccccccccccccccccccccccccccccccccc\"\n            transfer != null\n            transfer.to == \"0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\"\n            transfer.value <= 1000000\n            transfer.validBefore <= 2000000000\n        }\n\n        allow \"cancel\" when {\n            operation == \"cancelAuthorization\"\n            domain.name == \"Ether Mail\"\n            domain.version == \"1\"\n            domain.verifyingContract == \"0xcccccccccccccccccccccccccccccccccccccccc\"\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "bitcoin-transfer",
    "type": "bitcoin.transaction",
    "source": "language \"edict-v1\"\n\nauthority \"bitcoin-transfer\" {\n    intent = \"bitcoin.transaction\"\n    version = \"1\"\n    title = \"BTC small output with safe sighash\"\n\n    config {\n        network = \"MAINNET\"\n    }\n\n    fn permittedSpend(tx: Transaction): Boolean {\n        return (tx.protocol == \"BTC\"\n            and tx.sighash.all\n            and not tx.sighash.anyoneCanPay\n            and tx.outputs.all(output -> output.spendable)\n            and tx.totalOutput <= 100000\n            and tx.fee <= 10000)\n    }\n\n    policy \"test-bitcoin-btc-small-output\" {\n        allow \"allow-small-btc-output\" if (permittedSpend(transaction))\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "solana-transfer",
    "type": "solana.transaction",
    "source": "language \"edict-v1\"\n\nauthority \"solana-transfer\" {\n    intent = \"solana.transaction\"\n    version = \"1\"\n\n    let recipient = \"8qbHbw2BbbTHBW1sbeqakYXVKRQM8Ne7pLK7m6CVfeR\"\n\n    fn permittedInstruction(item: Instruction): Boolean {\n        if (item.type in [\"compute.limit\", \"compute.price\", \"memo\"]) {\n            return true\n        }\n        return (item.type == \"system.transfer\"\n            and item.call.arguments.to == recipient\n            and item.call.arguments.amount != null\n            and item.call.arguments.amount > 0\n            and item.call.arguments.amount <= 100)\n    }\n\n    fn permittedTransaction(tx: Transaction): Boolean {\n        return (tx.requiredSignatures == 1\n            and tx.instructions.count(item -> item.type == \"system.transfer\") == 1\n            and tx.instructions.all(item -> permittedInstruction(item)))\n    }\n\n    policy \"solana-native-transfer\" {\n        allow \"small-transfer\" if (permittedTransaction(transaction))\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "tron-transfer",
    "type": "tron.transaction",
    "source": "language \"edict-v1\"\n\nauthority \"tron-transfer\" {\n    intent = \"tron.transaction\"\n    version = \"1\"\n    description = \"Sign a TRON native transfer of up to 100 TRX to the configured recipient.\"\n\n    let recipient = \"T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb\"\n\n    fn permittedTransfer(item: Contract): Boolean {\n        return (item.type == \"TransferContract\"\n            and item.to == recipient\n            and item.amount != null\n            and item.amount > 0\n            and item.amount <= 100000000)\n    }\n\n    fn permittedTransaction(tx: Transaction): Boolean {\n        return (tx.feeLimit <= 30000000\n            and tx.contracts.count() == 1\n            and tx.contracts.all(item -> permittedTransfer(item)))\n    }\n\n    policy \"tron-native-transfer\" {\n        allow \"small-transfer\" if (permittedTransaction(transaction))\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "tron-contract",
    "type": "tron.transaction",
    "source": "language \"edict-v1\"\n\nauthority \"tron-contract\" {\n    intent = \"tron.transaction\"\n    version = \"1\"\n\n    contract token: tron {\n        address = \"TD5gsCwxykWsLN9aPrq2TAfNjByuZKYp4E\"\n        fn transfer(to: address, amount: uint256)\n    }\n\n    policy \"token-transfer\" {\n        allow when {\n            transaction.feeLimit <= 30000000\n            transaction.callValue == 0\n            transaction.callTokenValue == 0\n            transaction.tokenId == 0\n            tron.addressEquals(token.transfer.to, \"413333333333333333333333333333333333333333\")\n            token.transfer.amount > 0\n            token.transfer.amount <= 100000000\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "xrp-payment",
    "type": "xrp.transaction",
    "source": "language \"edict-v1\"\n\nauthority \"xrp-payment\" {\n    intent = \"xrp.transaction\"\n    version = \"1\"\n\n    let recipient = \"rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh\"\n\n    fn permittedPayment(tx: Transaction): Boolean {\n        return (tx.type == \"payment\"\n            and tx.lastLedgerSequence != null\n            and tx.fee <= 12\n            and tx.destination == recipient\n            and tx.destinationTag == 0\n            and tx.amount != null\n            and tx.amount > 0\n            and tx.amount <= 100)\n    }\n\n    policy \"xrp-native-payment\" {\n        allow \"small-payment\" if (permittedPayment(transaction))\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "xlm-payment",
    "type": "xlm.transaction",
    "source": "language \"edict-v1\"\n\nauthority \"xlm-payment\" {\n    intent = \"xlm.transaction\"\n    version = \"1\"\n    description = \"Sign one native XLM payment of up to 2 XLM to the configured recipient.\"\n    config { networkPassphrase = \"Standalone Network ; February 2017\" }\n\n    fn permittedPayment(operation: Operation): Boolean {\n        return (operation.transfer != null\n            and operation.transfer.type == \"native.transfer\"\n            and operation.transfer.to == \"GCATS5YOVB6ROX2WUNKGNQ2MP3GMXDMKSG2O4N5CLX3A6W4PZGZZI55U\"\n            and operation.transfer.amount > 0\n            and operation.transfer.amount <= 20000000)\n    }\n\n    fn permittedTransaction(tx: Transaction): Boolean {\n        return (tx.type == \"v1\"\n            and tx.fee <= 1000\n            and tx.sequence > 0\n            and tx.operations.count() == 1\n            and tx.operations.all(operation -> permittedPayment(operation)))\n    }\n\n    policy \"xlm-payment\" {\n        allow if (permittedTransaction(transaction))\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "soroban-call",
    "type": "xlm.transaction",
    "source": "language \"edict-v1\"\n\nauthority \"soroban-call\" {\n    intent = \"xlm.transaction\"\n    version = \"1\"\n    config { networkPassphrase = \"Standalone Network ; February 2017\" }\n\n    contract limits: soroban {\n        address = \"CADAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMSST\"\n        fn set_limit(period: symbol, amount: u32)\n    }\n\n    policy \"soroban-limit\" {\n        allow when {\n            transaction.fee > 0 and transaction.fee <= 1000000\n            transaction.sequence > 0\n            limits.set_limit.count() == 1\n            limits.set_limit.all(call -> call.period == \"daily\")\n            limits.set_limit.sum(call -> call.amount) <= 100\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "x509-server",
    "type": "x509.tbs-certificate",
    "source": "language \"edict-v1\"\n\nauthority \"x509-server\" {\n    intent = \"x509.tbs-certificate\"\n    version = \"1\"\n    title = \"Service leaf certificate\"\n\n    policy \"test-x509-service-leaf\" {\n        allow \"allow-service-leaf\" when {\n            version == 3\n            subject.commonName == \"api.svc.test\"\n            extensions.basicConstraints.present\n            not extensions.basicConstraints.cA\n            extensions.keyUsage.digitalSignature\n            extensions.extKeyUsage.serverAuth\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "ssh-command",
    "type": "ssh.certificate",
    "source": "language \"edict-v1\"\n\nauthority \"ssh-command\" {\n    intent = \"ssh.certificate\"\n    version = \"1\"\n    title = \"Status command on production hosts\"\n\n    policy \"status-command\" {\n        deny \"extensions\" if (certificate.extensions.count() > 0)\n        deny \"long-lived\" if (certificate.validBefore - Time.now() > Duration.minutes(5))\n\n        allow \"status\" when {\n            certificate.principals == [\"deploy\"]\n            certificate.sourceAddresses == [\"10.0.0.0/24\"]\n            certificate.forceCommand == \"/usr/local/bin/deploy status\"\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "jwt-access",
    "type": "jwt.claims",
    "source": "language \"edict-v1\"\n\nauthority \"jwt-access\" {\n    intent = \"jwt.claims\"\n    version = \"1\"\n    title = \"Short-lived access tokens for agents\"\n\n    config {\n        issuer = \"https://hub.example.com/v1/openid/agent-access\"\n        maxTtlSeconds = 900\n    }\n\n    input claims {\n        iss: Text\n        sub: Text\n        aud: Text\n        iat: Integer\n        exp: Integer\n        jti: Text\n        role: Text\n    }\n\n    policy \"read-only-access\" {\n        allow \"viewer\" when {\n            claims.aud == \"k8s-prod\"\n            claims.role == \"viewer\"\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "ap2-payment",
    "type": "ap2.mandate",
    "source": "language \"edict-v1\"\n\nauthority \"ap2-payment\" {\n    intent = \"ap2.mandate\"\n    version = \"1\"\n\n    config {\n        merchants = {\n            officeShop = {\n                website = \"https://office.example\"\n            }\n        }\n        methods = {\n            companyCard = {\n                id = \"card-1\"\n                type = \"card\"\n            }\n        }\n    }\n\n    policy \"office-purchases\" {\n        let maxPerPurchase = 10000\n        let maxPerRequest = 15000\n        deny \"request-total\" when {\n            not request.allAmountsKnown or purchases.map(p -> p.payment.amount).sum() > maxPerRequest\n        }\n        allow \"office-purchase\" when {\n            action.kind == \"purchase\"\n            checkout.content.merchant.website == merchants.officeShop.website\n            payment.payee.website == merchants.officeShop.website\n            payment.instrument.id == methods.companyCard.id\n            payment.instrument.type == methods.companyCard.type\n            payment.currency == \"USD\"\n            payment.amount <= maxPerPurchase\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  },
  {
    "id": "mcintent-payment",
    "type": "mcintent.mandate",
    "source": "language \"edict-v1\"\n\nauthority \"mcintent-payment\" {\n    intent = \"mcintent.mandate\"\n    version = \"1\"\n\n    config {\n        merchants = {\n            officeShop = {\n                website = \"https://office.example\"\n            }\n        }\n        methods = {\n            companyCard = {\n                id = \"card-1\"\n                type = \"card\"\n            }\n        }\n    }\n\n    policy \"office-purchases\" {\n        let maxPerPurchase = 10000\n        let maxPerRequest = 15000\n        deny \"request-total\" when {\n            not request.allAmountsKnown or purchases.map(p -> p.payment.amount).sum() > maxPerRequest\n        }\n        allow \"office-purchase\" when {\n            action.kind == \"purchase\"\n            checkout.content.merchant.website == merchants.officeShop.website\n            payment.payee.website == merchants.officeShop.website\n            payment.instrument.id == methods.companyCard.id\n            payment.instrument.type == methods.companyCard.type\n            payment.currency == \"USD\"\n            payment.amount <= maxPerPurchase\n        }\n    }\n}\n",
    "documentation": "docs/edict/README.md"
  }
];
