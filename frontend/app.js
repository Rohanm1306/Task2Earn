import {
  TransactionBuilder,
  Networks,
  Asset,
  Operation,
  Horizon,
  rpc,
  Contract,
  nativeToScVal,
  scValToNative,
  Account
} from '@stellar/stellar-sdk';
import freighterApi from '@stellar/freighter-api';

const server = new Horizon.Server('https://horizon-testnet.stellar.org');
const rpcServer = new rpc.Server('https://soroban-testnet.stellar.org');

// We map freighter methods from the object
const { isConnected, requestAccess, getAddress, signTransaction } = freighterApi;

// The deployment ID for Task2EarnContract that you just deployed.
const CONTRACT_ID = 'CCWSOYJSIT5Q23M2URSWXCZJTX4A6WZIDQLF2SKX2PX7S6SUNVYXCFZG';

// UI Elements
const connectBtn = document.getElementById('connectBtn');
const feedbackBanner = document.getElementById('feedbackBanner');
const feedbackIcon = document.getElementById('feedbackIcon');
const feedbackText = document.getElementById('feedbackText');
const taskBtns = document.querySelectorAll('.task-btn');

let userPublicKey = '';

// -- Init --
// No longer needed due to static imports
async function initFreighter() {}

// -- Wallet Logic --
async function connectWallet() {
  try {
    const result = await isConnected();
    if (!result || !result.isConnected) {
      showFeedback('Please install or enable Freighter wallet extension!', 'error');
      window.open('https://www.freighter.app/', '_blank');
      return;
    }

    const accessResponse = await requestAccess();
    if (accessResponse && accessResponse.error) {
      showFeedback('User declined to choose an account or unlock Freighter.', 'error');
      return;
    }

    const addressResult = await getAddress();
    
    if (addressResult && addressResult.address) {
      userPublicKey = addressResult.address;
      connectBtn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" class="lucide lucide-check-circle" stroke="var(--cyan-400, #22d3ee)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        ${userPublicKey.slice(0, 4)}...${userPublicKey.slice(-4)}
      `;
      connectBtn.classList.remove('bg-white/10');
      connectBtn.classList.add('bg-cyan-500/10', 'border-cyan-500/30');
      
      showFeedback('Wallet connected successfully! Checking your achievements...', 'info');
      console.log('Connected:', userPublicKey);
      
      // Check which tasks the user has already completed
      await checkCompletedTasks();
      
    } else {
      showFeedback('Could not read wallet address. Please check Freighter.', 'error');
    }
  } catch (err) {
    console.error('Wallet connection failed:', err);
    showFeedback('Failed to connect wallet: ' + (err.message || 'Unknown error'), 'error');
  }
}

async function checkCompletedTasks() {
  try {
    const contract = new Contract(CONTRACT_ID);
    for (const btn of taskBtns) {
      const taskId = btn.getAttribute('data-task-id');
      const isCompletedOp = contract.call(
        'is_completed',
        nativeToScVal(userPublicKey, { type: 'address' }),
        nativeToScVal(Number(taskId), { type: 'u32' })
      );
      
      const simulateTx = new TransactionBuilder(await server.loadAccount(userPublicKey), { fee: '100', networkPassphrase: Networks.TESTNET })
        .addOperation(isCompletedOp).setTimeout(30).build();
      
      const simResponse = await rpcServer.simulateTransaction(simulateTx);
      
      if (simResponse && simResponse.result && simResponse.result.retval) {
          const isCompleted = scValToNative(simResponse.result.retval);
          if (isCompleted === true) {
             btn.innerHTML = `✅ Claimed ${btn.getAttribute('data-amount')} XLM`;
             btn.classList.add('opacity-50', 'cursor-not-allowed', 'from-emerald-500');
             btn.disabled = true;
          }
      }
    }
    showFeedback('Achievements synced!', 'success');
  } catch (e) {
    console.warn("Could not fetch completed tasks:", e);
    showFeedback('Wallet connected successfully!', 'success');
  }
}

// -- Transaction Logic --
async function handleTaskClick(btn) {
  if (!userPublicKey) {
    showFeedback('Please connect your wallet first to claim rewards!', 'error');
    return;
  }

  const taskId = btn.getAttribute('data-task-id');
  const amountToReward = btn.getAttribute('data-amount'); // e.g. "1" XLM

  setLoading(btn, true);
  showFeedback(`Processing Task ${taskId}... Please sign in Freighter.`, 'info');

  try {
    const account = await server.loadAccount(userPublicKey);
    const contract = new Contract(CONTRACT_ID);

    // Call complete_task(env, user: Address, task_id: u32)
    const callTaskOperation = contract.call(
      'complete_task',
      nativeToScVal(userPublicKey, { type: 'address' }),
      nativeToScVal(Number(taskId), { type: 'u32' })
    );

    const contractTx = new TransactionBuilder(account, {
      fee: '1500',
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(callTaskOperation)
      .setTimeout(30)
      .build();

    const preparedContractTx = await rpcServer.prepareTransaction(contractTx);
    
    // Extractor
    const contractXdrToSign = typeof preparedContractTx.toXDR === 'function'
      ? preparedContractTx.toXDR()
      : preparedContractTx;

    const signedContractXdr = await signWithFreighter(contractXdrToSign);
    const signedContractTx = TransactionBuilder.fromXDR(signedContractXdr, Networks.TESTNET);

    const contractSend = await rpcServer.sendTransaction(signedContractTx);
    
    if (contractSend.status === 'ERROR') {
      const errorDetail = contractSend.errorResult ? contractSend.errorResult.toString() : 'Unknown RPC error';
      throw new Error('Contract invocation failed: ' + errorDetail);
    }

    let statusResponse = await rpcServer.getTransaction(contractSend.hash);
    while (statusResponse.status === 'NOT_FOUND' || statusResponse.status === 'PENDING') {
      await new Promise(resolve => setTimeout(resolve, 2000));
      statusResponse = await rpcServer.getTransaction(contractSend.hash);
    }

    if (statusResponse.status === 'FAILED') {
      const isAlreadyCompleted = statusResponse.resultXdr && statusResponse.resultXdr.includes('already completed');
      throw new Error(isAlreadyCompleted ? "You've already completed this task!" : 'Transaction failed on ledger.');
    }

    // Success styling
    showFeedback(`Congratulations! Task ${taskId} Completed. ${amountToReward} XLM Reward triggered!`, 'success');
    btn.innerHTML = `✅ Claimed ${amountToReward} XLM`;
    btn.classList.replace('from-cyan-500', 'from-emerald-500');
    btn.classList.replace('from-purple-500', 'from-emerald-500');
    btn.disabled = true;

  } catch (err) {
    console.error('Task transaction failed:', err);
    let errorMsg = err.message || 'Unknown error occurred.';
    if (errorMsg.includes('UnreachableCodeReached') || errorMsg.includes('InvalidAction') || errorMsg.includes('Task already completed')) {
      errorMsg = "Transaction failed: You have already completed this task!";
      showFeedback(errorMsg, 'error');
      // Update UI
      btn.innerHTML = `✅ Already Completed`;
      btn.classList.add('opacity-50', 'cursor-not-allowed');
      btn.disabled = true;
    } else {
      showFeedback(errorMsg, 'error');
    }
  } finally {
    setLoading(btn, false);
  }
}

async function signWithFreighter(txXdr) {
  let freighterResult;
  try {
    freighterResult = await signTransaction(txXdr, {
      networkPassphrase: Networks.TESTNET,
      address: userPublicKey,
    });
  } catch (fallbackErr) {
    freighterResult = await signTransaction(txXdr, { network: "TESTNET" });
  }

  if (freighterResult && typeof freighterResult === 'object' && freighterResult.error) {
    throw new Error(`Freighter signing failed: ${freighterResult.error}`);
  }

  const signedXdr = freighterResult && typeof freighterResult === 'object'
      ? (freighterResult.signedTxXdr || freighterResult.signedTx)
      : freighterResult;

  if (!signedXdr || typeof signedXdr !== 'string') {
    throw new Error('Transaction signing was rejected or failed. Unlock Freighter and approve.');
  }

  return signedXdr;
}

// -- UI Helpers --
function setLoading(btn, isLoading) {
  const loader = btn.querySelector('.loader');
  const textSpan = btn.querySelector('span');
  
  if (isLoading) {
    loader?.classList.remove('hidden');
    if (textSpan) textSpan.style.opacity = '0.5';
    btn.disabled = true;
  } else {
    loader?.classList.add('hidden');
    if (textSpan) textSpan.style.opacity = '1';
    // We don't blindly re-enable because success might disable it permanently
  }
}

function showFeedback(message, type) {
  if (!feedbackBanner) return;

  feedbackBanner.classList.remove('hidden', 'feedback-error', 'feedback-success', 'bg-blue-500/10', 'border-blue-500/30', 'text-blue-300');
  
  if (type === 'success') {
    feedbackBanner.classList.add('feedback-success');
    feedbackIcon.innerText = '✅';
  } else if (type === 'error') {
    feedbackBanner.classList.add('feedback-error');
    feedbackIcon.innerText = '⚠️';
  } else {
    // Info
    feedbackBanner.classList.add('bg-blue-500/10', 'border-blue-500/30', 'text-blue-300');
    feedbackIcon.innerText = 'ℹ️';
  }
  
  feedbackText.innerText = message;
}

// -- Event Listeners --
connectBtn.addEventListener('click', connectWallet);

taskBtns.forEach(btn => {
  btn.addEventListener('click', () => handleTaskClick(btn));
});

initFreighter().catch(e => console.error("Could not load Freighter module", e));
