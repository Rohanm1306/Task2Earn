#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, Address, Env};

#[test]
fn test_task_completion() {
    let env = Env::default();
    env.mock_all_auths();
    
    let contract_id = env.register(Task2EarnContract, ());
    let client = Task2EarnContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);

    // Initial state: not completed
    assert_eq!(client.is_completed(&user, &1), false);

    // Complete task 1
    client.complete_task(&user, &1);

    // Check state
    assert_eq!(client.is_completed(&user, &1), true);
    
    // Task 2 should still be uncompleted
    assert_eq!(client.is_completed(&user, &2), false);
}

#[test]
#[should_panic(expected = "Task already completed by this user")]
fn test_duplicate_completion_panics() {
    let env = Env::default();
    env.mock_all_auths();
    
    let contract_id = env.register(Task2EarnContract, ());
    let client = Task2EarnContractClient::new(&env, &contract_id);

    let user = Address::generate(&env);

    client.complete_task(&user, &1);
    
    // This should panic
    client.complete_task(&user, &1);
}
