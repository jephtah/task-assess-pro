# lopay-live-coding-exercise

## Test Overview

> **Note:** This project uses Podman for the database and ESLint/Prettier for code formatting. See [SETUP.md](./SETUP.md) for detailed setup instructions.

You are an engineer working on a codebase for a new payment processing system, and are tasked to implement a simple user account management feature.
The initial setup is already done, which includes a basic RESTful API. Your team has already partially implemented a user domain.

## Feature Description

The following **user stories** have been defined by the product team for the first iteration of this feature.

| User Story | Acceptance Criteria |
|------------|---------------------|
| As a user, I want to create an account so that I can manage my funds. | - The user can create an account with a unique name.<br>- The account is stored in the database.<br>- The user receives a confirmation message upon successful account creation. |
| As a user, I want to deposit funds into my account so that I can increase my balance. | - The user can deposit funds into their account.<br>- The deposited amount is added to the account balance.<br>- The user receives a confirmation message upon successful deposit. |
| As a user, I want to withdraw funds from my account so that I can use my balance. | - The user can withdraw funds from their account.<br>- The withdrawn amount is deducted from the account balance.<br>- The user receives a confirmation message upon successful withdrawal.<br>- The system prevents overdrafts (i.e., withdrawal amount cannot exceed the current balance). |
| As a user, I want to view my account details and transaction history so that I can track my funds. | - The user can view their account details, including the current balance.<br>- The user can view a list of all transactions (deposits and withdrawals) associated with their account. |

The product owner may have missed some details in the acceptance criteria, so you may encounter some edge cases or additional requirements during the implementation.

## Instructions

* Implement the above stories. We recommend spending ~4 hours on this task.
* Please make sure to handle potential edge cases and provide meaningful error responses where applicable (e.g., duplicate account names, invalid deposit amounts, overdraft protection, etc.).
* Write down your thoughts and approach to implementing these features as you go through this task, including any assumptions you make, the justifications for your design decisions, and any potential challenges you foresee.
* If you'd like to include any additional improvements/libraries, you are more than welcome to do so!

## Evaluation Criteria

* **Correctness**: The solution should meet all functional requirements.
* **Code Quality**: Code readability, maintainability, and adherence to best practices.
* **Efficiency**: Performance and scalability of the code, especially for database interactions.
* **Problem-Solving**: Approach and problem-solving, including debugging and handling edge cases.
* **Testing**: Meaningful unit tests.
