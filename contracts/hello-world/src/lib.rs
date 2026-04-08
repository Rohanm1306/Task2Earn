#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Completed(Address, u32),
}

#[contract]
pub struct Task2EarnContract;

#[contractimpl]
impl Task2EarnContract {
    pub fn complete_task(env: Env, user: Address, task_id: u32) {
        user.require_auth();

        let key = DataKey::Completed(user.clone(), task_id);
        
        if env.storage().persistent().has(&key) {
            panic!("Task already completed by this user");
        }
        
        env.storage().persistent().set(&key, &true);
    }

    pub fn is_completed(env: Env, user: Address, task_id: u32) -> bool {
        let key = DataKey::Completed(user, task_id);
        env.storage().persistent().has(&key)
    }
}

mod test;
