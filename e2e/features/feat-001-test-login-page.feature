Feature: FEAT-001 Test Login Page

  @FEAT-001 @FAC-001
  Scenario: The home page shows the form and preserves it across theme changes
    Given the test login site is available
    When I open the home page
    Then I see the heading "Test login", the Email field, the masked Password field and the "Check credentials" button
    And I see the explanation "This check does not sign you in."
    And the page uses the light appearance
    When I check the supplied test credentials, receive an accepted result and switch to the dark theme
    Then the page uses the dark appearance without changing the entered values or accepted result
    When I switch back to the light theme
    Then the light appearance returns without changing the entered values or accepted result

  @FEAT-001 @FAC-002
  Scenario: The supplied test credentials are accepted without signing in
    Given I am on the home page with the supplied test credentials entered
    When I select "Check credentials"
    Then the page sends a POST to /api/credential-check on its own origin
    And I see "Test credentials accepted." on the same page without navigating or signing in

  @FEAT-001 @FAC-003
  Scenario: Changing only the email replaces success with a generic mismatch
    Given I have received an accepted result for the supplied test credentials
    When I replace only the email with a different nonblank email and check the credentials
    Then "Test credentials not accepted. Check both fields and try again." replaces the accepted result
    And neither field is singled out as incorrect

  @FEAT-001 @FAC-003
  Scenario: Changing only the password replaces success with a generic mismatch
    Given I have received an accepted result for the supplied test credentials
    When I replace only the password with a different nonblank password and check the credentials
    Then "Test credentials not accepted. Check both fields and try again." replaces the accepted result
    And neither field is singled out as incorrect

  @FEAT-001 @FAC-004
  Scenario: An empty email receives feedback without a credential check
    Given I have received an accepted result for the supplied test credentials
    When I clear only the email and select "Check credentials"
    Then the accepted result is gone and only Email shows required-field feedback
    And focus moves to Email and no credential-check request is sent for this submission

  @FEAT-001 @FAC-004
  Scenario: An empty password receives feedback without a credential check
    Given I have received an accepted result for the supplied test credentials
    When I clear only the password and select "Check credentials"
    Then the accepted result is gone and only Password shows required-field feedback
    And focus moves to Password and no credential-check request is sent for this submission

  @FEAT-001 @FAC-004
  Scenario: Both empty fields receive feedback without a credential check
    Given I have received an accepted result for the supplied test credentials
    When I clear both fields and select "Check credentials"
    Then the accepted result is gone and both fields show required-field feedback
    And focus moves to Email, the first blank field, and no credential-check request is sent for this submission

  @FEAT-001 @FAC-004
  Scenario: Whitespace-only values count as blank without a credential check
    Given I have received an accepted result for the supplied test credentials
    When I replace both field values with only whitespace and select "Check credentials"
    Then the accepted result is gone and both fields show required-field feedback
    And focus moves to Email, the first blank field, and no credential-check request is sent for this submission

  @FEAT-001 @FAC-005
  Scenario: A failed check after success allows a manual retry
    Given I have received an accepted result for the supplied test credentials
    And the credential-check service cannot complete the next check
    When I check the same credentials again
    Then I see "Could not check credentials. Try again." on the same page without the previous accepted result
    When the service is available again and I manually select "Check credentials"
    Then I see "Test credentials accepted." again on the same page

  @FEAT-001 @FAC-006
  Scenario: The API returns a boolean match for the supplied test credentials
    Given I am authorized to call the credential-check API
    When I submit the supplied test credentials to the API
    Then the response has HTTP status 200 and reports a match as boolean true

  @FEAT-001 @FAC-006
  Scenario: The API returns a boolean mismatch for a different email
    Given I am authorized to call the credential-check API
    When I submit a different nonblank email with the supplied test password to the API
    Then the response has HTTP status 200 and reports a match as boolean false

  @FEAT-001 @FAC-006
  Scenario: The API returns the same boolean mismatch for a different password
    Given I am authorized to call the credential-check API
    When I submit the supplied test email with a different nonblank password to the API
    Then the response has HTTP status 200 and reports a match as boolean false

  @FEAT-001 @FAC-006
  Scenario: The API names only the empty email
    Given I am authorized to call the credential-check API
    When I submit an empty email and the supplied test password to the API
    Then the response has HTTP status 400 with a blank-field error naming only email

  @FEAT-001 @FAC-006
  Scenario: The API names only the empty password
    Given I am authorized to call the credential-check API
    When I submit the supplied test email and an empty password to the API
    Then the response has HTTP status 400 with a blank-field error naming only password

  @FEAT-001 @FAC-006
  Scenario: The API names both fields when both are empty
    Given I am authorized to call the credential-check API
    When I submit both fields empty to the API
    Then the response has HTTP status 400 with a blank-field error naming email and password

  @FEAT-001 @FAC-006
  Scenario: The API treats whitespace-only values as blank
    Given I am authorized to call the credential-check API
    When I submit only whitespace in both fields to the API
    Then the response has HTTP status 400 with a blank-field error naming email and password

  @FEAT-001 @FAC-006
  Scenario: The API names the omitted field
    Given I am authorized to call the credential-check API
    When I submit the supplied test email without a password field to the API
    Then the response has HTTP status 400 with a blank-field error naming only password

  @FEAT-001 @FAC-006
  Scenario: The API rejects malformed JSON with a generic error
    Given I am authorized to call the credential-check API
    When I send malformed JSON to the API
    Then the response has HTTP status 400 with a generic invalid-request error rather than a blank-field error

  @FEAT-001 @FAC-006
  Scenario: The API rejects a numeric password with the same generic error
    Given I am authorized to call the credential-check API
    When I submit the supplied test email and a number instead of password text to the API
    Then the response has HTTP status 400 with a generic invalid-request error rather than a blank-field error
