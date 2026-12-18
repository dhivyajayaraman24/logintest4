Feature: FEAT-000 Internal Test Login Foundation

  @FEAT-000 @FAC-001
  Scenario: The preview opens without a credential form
    Given the frontend preview is running
    When I open the preview home page
    Then I see the heading "Internal Test Login"
    And I do not see a credential form

  @FEAT-000 @FAC-002
  Scenario: The preview backend reports that it is healthy
    Given the preview backend is running
    When I request the backend health endpoint
    Then the response has HTTP status 200
    And the JSON response has a status of "ok"
