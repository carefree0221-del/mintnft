const DEFAULT_CONFIG = {
  nftName: "MAMEnft",
  nftSymbol: "MAMEnft",
  maxSupply: "1000",
  adminAddress: "0x3931EAd11d29fE16eEA7Ee06C21dfaEE3985CDb3",
  baseURI: "",
  appendJson: false,
};

const BSC_CHAIN_ID = 56;
const BSC_TESTNET_CHAIN_ID = 97;

let provider;
let account;
let compiledContract;
let compiledConfigKey = "";

const logOutput = document.querySelector("#logOutput");
const sourceOutput = document.querySelector("#sourceOutput");
const networkStatus = document.querySelector("#networkStatus");
const contractLink = document.querySelector("#contractLink");
const connectButton = document.querySelector("#connectButton");
const compileButton = document.querySelector("#compileButton");
const deployButton = document.querySelector("#deployButton");
const clearLogButton = document.querySelector("#clearLogButton");
const resetConfigButton = document.querySelector("#resetConfigButton");
const refreshSourceButton = document.querySelector("#refreshSourceButton");
const configForm = document.querySelector("#configForm");
const tokenPreview = document.querySelector("#tokenPreview");

function log(message) {
  const time = new Date().toLocaleTimeString();
  logOutput.textContent += `\n[${time}] ${message}`;
  logOutput.scrollTop = logOutput.scrollHeight;
}

function resetLog() {
  logOutput.textContent = "日志已清空。";
}

function shortAddress(address) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function scanBaseUrl(chainId) {
  if (chainId === BSC_CHAIN_ID) return "https://bscscan.com/address/";
  if (chainId === BSC_TESTNET_CHAIN_ID) return "https://testnet.bscscan.com/address/";
  return "";
}

function getConfig() {
  return {
    nftName: document.querySelector("#nftName").value.trim(),
    nftSymbol: document.querySelector("#nftSymbol").value.trim(),
    maxSupply: document.querySelector("#maxSupply").value.trim(),
    adminAddress: document.querySelector("#adminAddress").value.trim(),
    baseURI: document.querySelector("#baseURI").value.trim(),
    appendJson: document.querySelector("#appendJson").checked,
  };
}

function setConfig(config) {
  document.querySelector("#nftName").value = config.nftName;
  document.querySelector("#nftSymbol").value = config.nftSymbol;
  document.querySelector("#maxSupply").value = config.maxSupply;
  document.querySelector("#adminAddress").value = config.adminAddress;
  document.querySelector("#baseURI").value = config.baseURI;
  document.querySelector("#appendJson").checked = config.appendJson;
  handleConfigChange();
}

function configKey(config) {
  return JSON.stringify(config);
}

function validateConfig(config) {
  const supply = Number(config.maxSupply);

  if (!config.nftName) throw new Error("NFT 名称不能为空。");
  if (!config.nftSymbol) throw new Error("Symbol 不能为空。");
  if (!Number.isInteger(supply) || supply < 1 || supply > 20000) {
    throw new Error("总发行量必须是 1 到 20000 之间的整数。");
  }
  if (!/^0x[a-fA-F0-9]{40}$/.test(config.adminAddress)) {
    throw new Error("管理员地址格式不正确。");
  }

  return supply;
}

function solidityString(value) {
  return JSON.stringify(value);
}

function generateSource(config) {
  const supply = validateConfig(config);
  const appendJson = config.appendJson ? "true" : "false";

  return `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC165 {
    function supportsInterface(bytes4 interfaceId) external view returns (bool);
}

interface IERC721 is IERC165 {
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);

    function balanceOf(address owner) external view returns (uint256 balance);
    function ownerOf(uint256 tokenId) external view returns (address owner);
    function safeTransferFrom(address from, address to, uint256 tokenId, bytes calldata data) external;
    function safeTransferFrom(address from, address to, uint256 tokenId) external;
    function transferFrom(address from, address to, uint256 tokenId) external;
    function approve(address to, uint256 tokenId) external;
    function setApprovalForAll(address operator, bool approved) external;
    function getApproved(uint256 tokenId) external view returns (address operator);
    function isApprovedForAll(address owner, address operator) external view returns (bool);
}

interface IERC721Metadata is IERC721 {
    function name() external view returns (string memory);
    function symbol() external view returns (string memory);
    function tokenURI(uint256 tokenId) external view returns (string memory);
}

interface IERC721Receiver {
    function onERC721Received(address operator, address from, uint256 tokenId, bytes calldata data)
        external
        returns (bytes4);
}

contract MAMEnft is IERC721Metadata {
    uint256 public constant MAX_SUPPLY = ${supply};
    bool public constant APPEND_JSON = ${appendJson};

    string private constant TOKEN_NAME = ${solidityString(config.nftName)};
    string private constant TOKEN_SYMBOL = ${solidityString(config.nftSymbol)};

    address public owner;
    string private baseTokenURI = ${solidityString(config.baseURI)};

    mapping(uint256 => address) private owners;
    mapping(address => uint256) private balances;
    mapping(uint256 => address) private tokenApprovals;
    mapping(address => mapping(address => bool)) private operatorApprovals;

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event BaseURIUpdated(string newBaseURI);

    modifier onlyOwner() {
        require(msg.sender == owner, "MAMEnft: caller is not the owner");
        _;
    }

    constructor(address initialAdmin) {
        require(initialAdmin != address(0), "MAMEnft: admin is zero address");
        owner = initialAdmin;
        emit OwnershipTransferred(address(0), initialAdmin);

        for (uint256 tokenId = 1; tokenId <= MAX_SUPPLY; tokenId++) {
            _mint(initialAdmin, tokenId);
        }
    }

    function supportsInterface(bytes4 interfaceId) external pure override returns (bool) {
        return
            interfaceId == type(IERC165).interfaceId ||
            interfaceId == type(IERC721).interfaceId ||
            interfaceId == type(IERC721Metadata).interfaceId;
    }

    function name() external pure override returns (string memory) {
        return TOKEN_NAME;
    }

    function symbol() external pure override returns (string memory) {
        return TOKEN_SYMBOL;
    }

    function totalSupply() external pure returns (uint256) {
        return MAX_SUPPLY;
    }

    function balanceOf(address tokenOwner) public view override returns (uint256) {
        require(tokenOwner != address(0), "MAMEnft: balance query for zero address");
        return balances[tokenOwner];
    }

    function ownerOf(uint256 tokenId) public view override returns (address) {
        address tokenOwner = owners[tokenId];
        require(tokenOwner != address(0), "MAMEnft: invalid token ID");
        return tokenOwner;
    }

    function tokenURI(uint256 tokenId) external view override returns (string memory) {
        ownerOf(tokenId);

        if (bytes(baseTokenURI).length == 0) {
            return "";
        }

        if (APPEND_JSON) {
            return string.concat(baseTokenURI, _toString(tokenId), ".json");
        }

        return string.concat(baseTokenURI, _toString(tokenId));
    }

    function setBaseURI(string calldata newBaseURI) external onlyOwner {
        baseTokenURI = newBaseURI;
        emit BaseURIUpdated(newBaseURI);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "MAMEnft: new owner is zero address");
        address previousOwner = owner;
        owner = newOwner;
        emit OwnershipTransferred(previousOwner, newOwner);
    }

    function approve(address to, uint256 tokenId) external override {
        address tokenOwner = ownerOf(tokenId);
        require(to != tokenOwner, "MAMEnft: approval to current owner");
        require(
            msg.sender == tokenOwner || isApprovedForAll(tokenOwner, msg.sender),
            "MAMEnft: caller is not owner nor approved for all"
        );

        tokenApprovals[tokenId] = to;
        emit Approval(tokenOwner, to, tokenId);
    }

    function getApproved(uint256 tokenId) public view override returns (address) {
        ownerOf(tokenId);
        return tokenApprovals[tokenId];
    }

    function setApprovalForAll(address operator, bool approved) external override {
        require(operator != msg.sender, "MAMEnft: approve to caller");
        operatorApprovals[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function isApprovedForAll(address tokenOwner, address operator) public view override returns (bool) {
        return operatorApprovals[tokenOwner][operator];
    }

    function transferFrom(address from, address to, uint256 tokenId) public override {
        require(_isApprovedOrOwner(msg.sender, tokenId), "MAMEnft: caller is not owner nor approved");
        _transfer(from, to, tokenId);
    }

    function safeTransferFrom(address from, address to, uint256 tokenId) external override {
        safeTransferFrom(from, to, tokenId, "");
    }

    function safeTransferFrom(address from, address to, uint256 tokenId, bytes memory data) public override {
        transferFrom(from, to, tokenId);
        require(_checkOnERC721Received(from, to, tokenId, data), "MAMEnft: transfer to non receiver");
    }

    function _mint(address to, uint256 tokenId) private {
        require(to != address(0), "MAMEnft: mint to zero address");
        require(owners[tokenId] == address(0), "MAMEnft: token already minted");

        balances[to] += 1;
        owners[tokenId] = to;

        emit Transfer(address(0), to, tokenId);
    }

    function _transfer(address from, address to, uint256 tokenId) private {
        require(ownerOf(tokenId) == from, "MAMEnft: transfer from incorrect owner");
        require(to != address(0), "MAMEnft: transfer to zero address");

        delete tokenApprovals[tokenId];

        balances[from] -= 1;
        balances[to] += 1;
        owners[tokenId] = to;

        emit Transfer(from, to, tokenId);
    }

    function _isApprovedOrOwner(address spender, uint256 tokenId) private view returns (bool) {
        address tokenOwner = ownerOf(tokenId);
        return spender == tokenOwner || getApproved(tokenId) == spender || isApprovedForAll(tokenOwner, spender);
    }

    function _checkOnERC721Received(address from, address to, uint256 tokenId, bytes memory data)
        private
        returns (bool)
    {
        if (to.code.length == 0) {
            return true;
        }

        try IERC721Receiver(to).onERC721Received(msg.sender, from, tokenId, data) returns (bytes4 retval) {
            return retval == IERC721Receiver.onERC721Received.selector;
        } catch {
            return false;
        }
    }

    function _toString(uint256 value) private pure returns (string memory) {
        if (value == 0) {
            return "0";
        }

        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }

        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + uint256(value % 10)));
            value /= 10;
        }

        return string(buffer);
    }
}
`;
}

function updatePreview() {
  const config = getConfig();
  if (!config.baseURI) {
    tokenPreview.textContent = "未设置 baseURI";
    return;
  }

  tokenPreview.textContent = `${config.baseURI}1${config.appendJson ? ".json" : ""}`;
}

function refreshSource() {
  try {
    sourceOutput.textContent = generateSource(getConfig());
  } catch (error) {
    sourceOutput.textContent = error.message;
  }
}

function handleConfigChange() {
  compiledContract = null;
  compiledConfigKey = "";
  deployButton.disabled = true;
  contractLink.textContent = "等待部署";
  contractLink.href = "#";
  updatePreview();
  refreshSource();
}

async function connectWallet() {
  if (!window.ethereum) {
    log("未检测到 MetaMask。请先安装或打开钱包浏览器。");
    return;
  }

  provider = window.ethereum;
  const accounts = await provider.request({ method: "eth_requestAccounts" });
  account = accounts[0];

  const chainId = Number(await provider.request({ method: "eth_chainId" }));
  const networkName =
    chainId === BSC_CHAIN_ID
      ? "BSC 主网"
      : chainId === BSC_TESTNET_CHAIN_ID
        ? "BSC 测试网"
        : `Chain ${chainId}`;

  networkStatus.textContent = `${networkName} · ${shortAddress(account)}`;
  log(`钱包已连接：${account}`);

  const config = getConfig();
  if (account.toLowerCase() !== config.adminAddress.toLowerCase()) {
    log("提醒：当前钱包不是管理员地址。部署交易可以由当前钱包发起，但 NFT 会全部发到表单里的管理员地址。");
  }

  if (compiledContract && compiledConfigKey === configKey(config)) {
    deployButton.disabled = false;
  }
}

function compileInWorker(input) {
  return new Promise((resolve, reject) => {
    const worker = new Worker("./compiler-worker.js");

    worker.onmessage = (event) => {
      worker.terminate();

      if (event.data.ok) {
        resolve(event.data.output);
        return;
      }

      reject(new Error(event.data.error || "Solidity 编译失败。"));
    };

    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || "Solidity 编译器加载失败。"));
    };

    worker.postMessage(input);
  });
}

async function compileContract() {
  const config = getConfig();
  const source = generateSource(config);
  const input = {
    language: "Solidity",
    sources: {
      "MAMEnft.sol": {
        content: source,
      },
    },
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      outputSelection: {
        "*": {
          "*": ["abi", "evm.bytecode.object"],
        },
      },
    },
  };

  log("正在按当前配置编译合约...");
  const output = JSON.parse(await compileInWorker(JSON.stringify(input)));

  const errors = output.errors || [];
  const fatalErrors = errors.filter((item) => item.severity === "error");
  errors.forEach((item) => log(item.formattedMessage.trim()));

  if (fatalErrors.length > 0) {
    throw new Error("合约编译失败。");
  }

  const contract = output.contracts["MAMEnft.sol"].MAMEnft;
  compiledContract = {
    abi: contract.abi,
    bytecode: `0x${contract.evm.bytecode.object}`,
  };
  compiledConfigKey = configKey(config);

  log(`编译成功：${config.nftName} / ${config.nftSymbol} / 总量 ${config.maxSupply}`);

  if (account) {
    deployButton.disabled = false;
  }
}

async function deployContract() {
  const config = getConfig();
  validateConfig(config);

  if (!provider || !account) {
    log("请先连接钱包。");
    return;
  }

  if (!compiledContract || compiledConfigKey !== configKey(config)) {
    log("配置已变更，请先重新编译合约。");
    deployButton.disabled = true;
    return;
  }

  const chainId = Number(await provider.request({ method: "eth_chainId" }));
  if (![BSC_CHAIN_ID, BSC_TESTNET_CHAIN_ID].includes(chainId)) {
    log("提醒：当前不是 BSC 主网或 BSC 测试网，请确认网络后再部署。");
  }

  deployButton.disabled = true;
  log(`正在部署，NFT 会全部发到管理员地址：${config.adminAddress}`);

  const data = `${compiledContract.bytecode}${encodeAddressConstructor(config.adminAddress)}`;
  const txHash = await provider.request({
    method: "eth_sendTransaction",
    params: [
      {
        from: account,
        data,
      },
    ],
  });

  log(`部署交易已发送：${txHash}`);
  log("等待链上确认...");

  const receipt = await waitForReceipt(txHash);
  if (receipt.status !== "0x1" || !receipt.contractAddress) {
    throw new Error("部署交易未成功，请到区块浏览器查看失败原因。");
  }

  log(`部署成功：${receipt.contractAddress}`);

  const base = scanBaseUrl(chainId);
  contractLink.textContent = receipt.contractAddress;

  if (base) {
    contractLink.href = `${base}${receipt.contractAddress}`;
  } else {
    contractLink.removeAttribute("href");
  }

  deployButton.disabled = false;
}

function encodeAddressConstructor(address) {
  return address.toLowerCase().replace(/^0x/, "").padStart(64, "0");
}

async function waitForReceipt(txHash) {
  for (let attempt = 0; attempt < 120; attempt++) {
    const receipt = await provider.request({
      method: "eth_getTransactionReceipt",
      params: [txHash],
    });

    if (receipt) {
      return receipt;
    }

    await new Promise((resolve) => setTimeout(resolve, 3000));
  }

  throw new Error("等待交易确认超时，请到区块浏览器查询交易状态。");
}

configForm.addEventListener("input", handleConfigChange);

resetConfigButton.addEventListener("click", () => {
  setConfig(DEFAULT_CONFIG);
  log("配置已恢复默认。");
});

refreshSourceButton.addEventListener("click", refreshSource);

connectButton.addEventListener("click", () => {
  connectWallet().catch((error) => log(error.message));
});

compileButton.addEventListener("click", () => {
  compileContract().catch((error) => log(error.message));
});

deployButton.addEventListener("click", () => {
  deployContract().catch((error) => {
    deployButton.disabled = false;
    log(error.message);
  });
});

clearLogButton.addEventListener("click", resetLog);

if (window.ethereum) {
  window.ethereum.on("chainChanged", () => window.location.reload());
  window.ethereum.on("accountsChanged", () => window.location.reload());
}

setConfig(DEFAULT_CONFIG);
